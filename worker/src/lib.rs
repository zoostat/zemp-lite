//! The Zeff engine as Zemp's worker (Zemp Specification, section 3: "the engine runs in its
//! own worker, so the interface never freezes"; Engine and Project Specification, section
//! 8.3, point 7).
//!
//! A [`Host`] is one project held in memory. The interface gives it the project's files, asks
//! it to run a script, and is told the run's steps and what it prints as it goes, each as one
//! line of JSON, then its outcome: this much is the host of the engine's own browser build
//! (`zeff-web`), whose events and default memory budget are used as they are. One thing is
//! added. A file of the project is given back, so that the interface can read what a run
//! wrote: at Zeff 0.7.0 and 0.8.0 a figure leaves the engine only as a file `export` writes
//! (docs/decisions.md, 15 November 2026). And from Zeff 0.8.0 the host tells, for a text, where
//! each statement begins and ends, and with a run's outcome, for each statement, what it
//! printed and said at the width asked, what it made and how large a frame it made, all in
//! the engine's own words (docs/decisions.md, 21 November 2026, release 0.2, step 3).
//!
//! The functions here are plain Rust and are tested natively; `browser` binds them for
//! WebAssembly, and `js/` holds the worker script that carries the messages.

use std::cell::{Cell, RefCell};
use std::path::{Component, Path, PathBuf};
use zeff_diagnostics::json_string;
use zeff_diagnostics::{Diagnostic, Severity, Source, Sources};
use zeff_engine::control::{Control, Event};
use zeff_engine::dependencies::graph;
use zeff_engine::fs::FileSystem;
use zeff_engine::interpreter::{MemoryNote, Output, PlotMade};
use zeff_engine::language::outline::{sections_of, statements_in};
use zeff_engine::language::{Position, Range, offset, position};
use zeff_engine::project::Project;
use zeff_engine::run::{
    Frames, RunOptions, check_in_project, run_script_keeping, run_script_showing,
};
use zeff_engine::statements::statement_facts;
use zeff_ir::Statement;
use zeff_web::{default_budget, event_json};

#[cfg(target_arch = "wasm32")]
mod browser;
mod graph;
pub mod index;
mod seen;
mod view;
mod writes;
mod written;

use written::Recording;

/// Where the project lies in the worker's memory.
const ROOT: &str = "/project";

/// The version of the engine in the worker.
pub fn engine_version() -> &'static str {
    zeff_engine::VERSION
}

/// The place in memory of a path given from the project's folder (`data/wages.csv`,
/// `/output/fig1.svg`), or `None` for a path that would leave the project: one with `..` in
/// it, or with nothing in it.
fn inside(path: &str) -> Option<PathBuf> {
    let mut place = PathBuf::from(ROOT);
    let mut parts = 0;
    for part in Path::new(path.trim_start_matches('/')).components() {
        match part {
            Component::Normal(name) => {
                place.push(name);
                parts += 1;
            }
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => return None,
        }
    }
    (parts > 0).then_some(place)
}

/// One statement of a script as the engine reads it: where it begins and ends, as lines
/// counted from 1, and its kind (`statement`, `function` or `use`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Ranged {
    pub line: u32,
    pub end: u32,
    pub kind: &'static str,
}

/// The statements of a text, in order, as the engine's outline gives them (Zeff 0.8.0, step
/// 8b): a chain written over several lines is one statement.
pub fn statements(script: &str, text: &str) -> Vec<Ranged> {
    let whole = Range {
        start: Position {
            line: 0,
            character: 0,
        },
        end: position(text, text.len()),
    };
    statements_in(script, text, whole)
        .into_iter()
        .map(|statement| {
            let (start, end) = (statement.range.start, statement.range.end);
            // A range ends before its end; where it ends at the start of a line, its last line
            // is the one before.
            let last = if end.character == 0 && end.line > start.line {
                end.line - 1
            } else {
                end.line
            };
            Ranged {
                line: start.line + 1,
                end: last + 1,
                kind: statement.kind.name(),
            }
        })
        .collect()
}

/// The explained page of a code (`W0201`, or a diagnostic's `zeff://explain/W0201` link), as
/// `zeff explain <code> --format json` gives it, as a line of JSON of type `explained`; or of
/// type `error` for a code no page explains. It needs no project.
pub fn explain(code: &str) -> String {
    zeff_web::explain(code)
}

/// Every code with an explained page, by family, as a line of JSON of type `codes`.
pub fn explained_codes() -> String {
    zeff_web::explained_codes()
}

/// The index of the methods (open decision #211, stage 2; Zeff 0.10.0), as a line of JSON of
/// type `methods`: the engine's version and its topics in order, each with its methods by
/// name, file name, one line and call; or of type `error` where the index did not build. It
/// needs no project.
pub fn methods_index() -> String {
    zeff_web::methods()
}

/// The page of a method, by its name or its file name, as a line of JSON of type `method`,
/// every part of the page apart and the page as printed; or of type `error` for a name no
/// method has.
pub fn method_page(name: &str) -> String {
    zeff_web::method(name)
}

/// The pages of the language (#211, item 8), as a line of JSON of type `language`: each by
/// name, file name, one line and the words of the language it is found by.
pub fn language_index() -> String {
    zeff_web::language()
}

/// A page of the language, by its name, its file name or a word of the language it is found
/// by (`NA`, `for`), as a line of JSON of type `language_page`; or of type `error`.
pub fn language_page(name: &str) -> String {
    zeff_web::language_page(name)
}

/// The files of a replication package as `zeff verify` unpacks them (release 0.5, step 30;
/// open decision #117): each by its name in the package, with `/` between the parts, and its
/// bytes, in the order of the names. The engine unpacks a package under two folders, the
/// project's and that of the data roots it brought; here both are named as the package
/// names them, the roots under `.zeff/roots/`. `Err` with the engine's sentence where it
/// refuses the package: a name that would leave the folder, a file there twice, an archive
/// that cannot be read.
///
/// The interface unpacks a package itself, by the reader that opens an exported project
/// (`src/project/zip.ts`), which holds an archive to the memory the browser has. This is the
/// engine's own unpacking, which the interface's is held to on every package of the samples
/// and the studies, and which **Verify** uses.
pub fn package_files(archive: &[u8], shown: &str) -> Result<Vec<(String, Vec<u8>)>, String> {
    let fs = zeff_engine::fs::MemoryFileSystem::new();
    let given = Path::new("/given/package.zip");
    let project = Path::new("/unpacked/project");
    let roots = Path::new("/unpacked/roots");
    fs.add_file(given, archive);
    fs.add_dir(project);
    fs.add_dir(roots);
    zeff_engine::verify::unpack_archive(
        &fs,
        given,
        shown,
        project,
        roots,
        zeff_engine::verify::FILE_CEILING,
    )?;
    fn walk(
        fs: &dyn FileSystem,
        folder: &Path,
        name: &str,
        found: &mut Vec<(String, Vec<u8>)>,
    ) -> Result<(), String> {
        let unread = |error: std::io::Error| format!("cannot read what was unpacked: {error}");
        for entry in fs.list(folder).map_err(unread)? {
            let path = folder.join(&entry);
            let named = match name {
                "" => entry.clone(),
                _ => format!("{name}/{entry}"),
            };
            if fs.is_dir(&path) {
                walk(fs, &path, &named, found)?;
            } else {
                found.push((named, fs.map(&path).map_err(unread)?.to_vec()));
            }
        }
        Ok(())
    }
    let mut found = Vec::new();
    walk(&fs, project, "", &mut found)?;
    walk(&fs, roots, zeff_engine::replication::ROOTS, &mut found)?;
    found.sort_by(|a, b| a.0.cmp(&b.0));
    Ok(found)
}

/// The index of the help, as a line of JSON of type `helpIndex` (`index::help_index`): the
/// packages shipped with their functions, each with its one-line summary and its R and Stata
/// names, and the shipped datasets. It needs no project. Where the registry did not build,
/// which stops every run too, the index is empty.
pub fn help_index() -> String {
    match zeff_engine::registry::registry() {
        Ok(registry) => index::help_index(registry, engine_version()),
        Err(_) => format!(
            "{{\"type\": \"helpIndex\", \"engine\": {}, \"packages\": [], \"datasets\": []}}",
            json_string(engine_version())
        ),
    }
}

/// The statements of a text as a JSON array of `{line, end, kind}`.
fn ranges_json(script: &str, text: &str) -> String {
    let listed: Vec<String> = statements(script, text)
        .iter()
        .map(|one| {
            format!(
                "{{\"line\": {}, \"end\": {}, \"kind\": \"{}\"}}",
                one.line, one.end, one.kind
            )
        })
        .collect();
    format!("[{}]", listed.join(", "))
}

/// A section of a script (open decision #178): the line of its heading and its last line,
/// counted from 1, its level (1 for `// # Title`, 2 for `// ## Title`) and its title.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Sectioned {
    pub line: u32,
    pub end: u32,
    pub level: u8,
    pub title: String,
}

/// The sections of a text, in the order written, as the engine reads them (`sections_of`,
/// from Zeff 0.9.0: what its language server reports as the outline of a document). A
/// heading counts where it stands between the statements of the script. Until release 0.3
/// the interface read the comments itself.
pub fn sections(script: &str, text: &str) -> Vec<Sectioned> {
    sections_of(script, text)
        .into_iter()
        .map(|section| Sectioned {
            line: section.line + 1,
            end: section.end_line + 1,
            level: section.level,
            title: section.title,
        })
        .collect()
}

/// The statements of a text as a line of JSON of type `statements`, with its sections: both
/// are the engine's reading of the same text, asked for by one question.
pub fn statements_json(script: &str, text: &str) -> String {
    let sections: Vec<String> = sections(script, text)
        .iter()
        .map(|one| {
            format!(
                "{{\"line\": {}, \"end\": {}, \"level\": {}, \"title\": {}}}",
                one.line,
                one.end,
                one.level,
                json_string(&one.title)
            )
        })
        .collect();
    format!(
        "{{\"type\": \"statements\", \"statements\": {}, \"sections\": [{}]}}",
        ranges_json(script, text),
        sections.join(", ")
    )
}

/// The text with every statement that does not begin on one of `lines` blanked: each of its
/// characters but the line breaks becomes a space, so that every line and column of what
/// stays is where it was, and the engine names the script's own lines. A function, a `use`,
/// a comment and a blank line stay as they are.
pub fn only(script: &str, text: &str, lines: &[u32]) -> String {
    let mut bytes = text.as_bytes().to_vec();
    let whole = Range {
        start: Position {
            line: 0,
            character: 0,
        },
        end: position(text, text.len()),
    };
    for statement in statements_in(script, text, whole) {
        if statement.kind.name() != "statement" || lines.contains(&(statement.range.start.line + 1))
        {
            continue;
        }
        let (from, to) = (
            offset(text, statement.range.start),
            offset(text, statement.range.end),
        );
        for byte in &mut bytes[from..to] {
            // A byte of a character of several bytes becomes a space each, which keeps the
            // text valid and every later byte where it was.
            if *byte != b'\n' && *byte != b'\r' {
                *byte = b' ';
            }
        }
    }
    String::from_utf8(bytes).unwrap_or_else(|_| text.to_string())
}

/// How a run is asked for: the memory the device reports, where it reports any; the width
/// tables are printed at, 0 for the engine's own; the lines of the statements to run alone,
/// where only some are to run; whether the run is made aside, for the plots of its script
/// alone; whether the run is recorded in the project; and whether it passes over the results
/// kept of earlier runs and computes every statement (see [`Host::run`]).
#[derive(Debug, Clone, Copy, Default)]
pub struct Asked<'a> {
    pub device_bytes: Option<u64>,
    pub width: usize,
    pub only: Option<&'a [u32]>,
    pub aside: bool,
    pub record: bool,
    pub fresh: bool,
}

/// The commit of Zeff this worker is built from, as `Cargo.toml` pins it. It names the build
/// in the key of every result kept (see [`Host::run_options`]).
pub const ENGINE_COMMIT: &str = "d0f1e9af3d96ef0fcd3009ebd9fe6c5652df7903";

/// The plots of the latest run of one script (open decision #298; Zemp Lite 0.4, step 6): the
/// script, the text that ran, the plots its statements made, and which run of the host's it
/// was, counted from 1, so that the oldest is known.
struct KeptPlots {
    script: String,
    text: String,
    plots: Vec<PlotMade>,
    run: u64,
}

/// The share of a browser's default memory budget for a run that the plots kept of every
/// script's latest run may hold, by the measure of [`held_by`]: a quarter.
const KEPT_SHARE: u64 = 4;

/// What the plots of some runs hold in memory, as a measure for the budget of the plots kept:
/// eight bytes for each cell of each frame they are drawn from, a frame that several plots
/// share counted once. It is no count of the true bytes (a text is more than eight, a flag
/// less); it is the same on every machine, which a budget must be.
fn held_by<'a>(kept: impl Iterator<Item = &'a KeptPlots>) -> u64 {
    let mut seen: Vec<*const ()> = Vec::new();
    let mut bytes = 0u64;
    for made in kept.flat_map(|one| one.plots.iter()) {
        let table = &made.plot.frame.table;
        let place = std::rc::Rc::as_ptr(table).cast::<()>();
        if seen.contains(&place) {
            continue;
        }
        seen.push(place);
        bytes = bytes.saturating_add(
            (table.rows() as u64)
                .saturating_mul(table.names().len() as u64)
                .saturating_mul(8),
        );
    }
    bytes
}

/// How the data viewer shows a frame (#75): sorted by a variable (`true` for descending) or
/// not; kept to the rows of the condition last given to [`Host::filter`] or not; and kept to
/// the rows with a cell that holds `search`.
#[derive(Debug, Clone, Copy, Default)]
pub struct Shown<'a> {
    pub sort: Option<(&'a str, bool)>,
    pub filtered: bool,
    pub search: &'a str,
}

/// The binding the viewer's filter is run into; the user never sees it, since the statement
/// copied is written with the frame's own name.
const FILTERED: &str = "zemp_viewer_rows";

/// The binding the import preview reads a file into; the user never sees it, since the
/// statement written has the name the user gave.
const PREVIEWED: &str = "zemp_import_preview";

/// Never cancelled: a filter is short, and runs only the statements it needs.
fn never() -> bool {
    false
}

/// A frame kept to the rows of a condition: the frame's name, the condition, and the frame
/// the engine made of them.
type Filtered = (String, String, zeff_core::value::Frame);

/// What a statement printed: the line it begins on, its output as the run printed it, and the
/// values in it with their places.
type Printed = (u32, String, Vec<zeff_core::runtime::Shown>);

/// The script an example of Help is run as: the name the engine runs the examples of its own
/// pages under, which is the name a diagnostic of an example shows.
pub const EXAMPLES_SCRIPT: &str = "examples.zeff";

/// The narrowest page a print is made for, as `--width` has it.
const NARROWEST: usize = 40;

/// A project in memory, and the runs made in it.
pub struct Host {
    /// The project as the engine sees it, in memory, noting what a run writes.
    fs: Recording,
    /// The engine's language server (`zeff-lsp`), over the project as this host holds it.
    language: RefCell<zeff_lsp::Server>,
    /// The frames the bindings of the last run held when it ended, for the interface to show.
    frames: RefCell<Frames>,
    /// The script and the text the last run ran, which a filter runs again with its statement.
    last: RefCell<Option<(String, String)>>,
    /// What each statement of the last run printed, by the line it begins on, with the values
    /// it printed and their places in it: what its print is made again from at another width,
    /// without a new run (open decision #175, C6; from Zeff 0.9.0).
    prints: RefCell<Vec<Printed>>,
    /// The plots the statements of each script's latest run made, each with the line of its
    /// statement and the name that binds it where one does: what a figure is laid out from at
    /// the size of its place, without a new run (open decision #197; from Zeff 0.9.0). From
    /// Zemp Lite 0.4 the plots of every script's latest run are kept, not those of the last
    /// run alone (open decision #298), within a budget (see [`Host::keep_plots`]).
    plots: RefCell<Vec<KeptPlots>>,
    /// How many runs this host has made, so that each kept run knows its turn.
    runs: Cell<u64>,
    /// The budget of the plots kept, where a test sets one; the share of the run's otherwise.
    plots_budget: Cell<Option<u64>>,
    /// The memory a run, a filter of rows and a report may use, where the program around the
    /// host gives it (see [`Host::give_budget`]); a browser's own reckoning otherwise.
    budget: Cell<Option<u64>>,
    /// From how long a statement's result is kept in the result cache, in microseconds,
    /// where one was given (see [`Host::keep_results_from`]); the engine's figure otherwise.
    kept_from: Cell<Option<i64>>,
    /// Whether the runs of this host keep nothing in the result cache and read nothing from
    /// it: so for the session of Help's examples (see [`Host::examples`]).
    plain: Cell<bool>,
    /// The viewer's frame kept to the rows of a condition, until the next run.
    filtered: RefCell<Option<Filtered>>,
    /// The rows of the viewer's last view, by what made them, so that a scroll does not put
    /// them in order again.
    kept: RefCell<Option<(String, Vec<usize>)>>,
    /// The small distributions of the headers of the viewer's last frame, by what made it.
    bars: RefCell<Option<(String, Vec<String>)>>,
}

/// What the engine says of a project whose `zeff.toml` names another engine than this one
/// (Z0710), as the command line words it, or `None` where the project names this engine. From
/// Zeff 0.9.0 the command line makes this check and the engine's library runs what it is
/// given; so the worker makes it wherever it would run the project's code (release 0.3,
/// step 3b): a project is run on the engine it names, and on no other.
fn another_engine(project: &Project) -> Option<String> {
    let diagnostic = project.check_pin().err()?;
    let mut sources = Sources::new();
    sources.add(Source::new(
        zeff_engine::project::MANIFEST,
        project.manifest_text.clone(),
    ));
    Some(diagnostic.render(&sources))
}

/// The script the rows of a frame are kept to a condition in: a script of the scratch project
/// a filter is run in (see [`Host::filter`]), which no reader's project holds.
const FILTER_SCRIPT: &str = "scripts/rows.zeff";

/// The value labels a variable carries, each value with its label, as a further member of its
/// record, `labels`; empty where it carries none. A decimal variable may carry them too, as
/// one R's `haven` wrote does (release 0.5, step 21).
fn value_labels(column: &zeff_columns::Column) -> String {
    let labels: Vec<String> = column
        .metadata()
        .value_labels()
        .unwrap_or_default()
        .iter()
        .map(|(value, label)| format!("[{}, {}]", json_string(value), json_string(label)))
        .collect();
    if labels.is_empty() {
        return String::new();
    }
    format!(", \"labels\": [{}]", labels.join(", "))
}

/// The codes a variable's missing values had in the file it was read from (`.a` of Stata), as
/// a further member of a variable's record, `missingCodes`; empty where it carries none.
fn missing_codes(column: &zeff_columns::Column) -> String {
    column
        .metadata()
        .get(zeff_columns::MetadataKey::MissingCodes)
        .and_then(zeff_columns::parse_json_strings)
        .filter(|codes| !codes.is_empty())
        .map_or(String::new(), |codes| {
            let codes: Vec<String> = codes.iter().map(|code| json_string(code)).collect();
            format!(", \"missingCodes\": [{}]", codes.join(", "))
        })
}

/// How many lines of a text the import preview shows for its fields to be marked on, and how
/// many characters of each.
const LINES_SHOWN: usize = 8;
const LINE_SHOWN: usize = 400;

/// What there is to choose from in a data file, for the import preview ([`Host::looked`]).
#[derive(Default)]
struct Found {
    sheets: Vec<String>,
    members: Vec<String>,
    arrays: Vec<String>,
    lines: Vec<String>,
    /// The characters of the longest line of the whole file, where `lines` has any.
    longest: usize,
}

/// A file's extension in small letters, without its point; empty where it has none.
fn extension_of(path: &str) -> String {
    Path::new(path)
        .extension()
        .and_then(|one| one.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
}

/// The names of a workbook's sheets, in its order, from the engine's own reader; none for one
/// it cannot open. The reader is asked for sheet 0: sheets are counted from 1, so it reads the
/// cells of none and names them all.
fn sheets(bytes: &[u8], kind: zeff_columns::workbook::Kind) -> Vec<String> {
    use zeff_columns::workbook::{self, Ask, Sheet, WorkbookError};
    let ask = Ask {
        sheet: Some(Sheet::Number(0)),
        range: None,
        header: true,
        na: Vec::new(),
    };
    match workbook::read(bytes, kind, &ask) {
        Err(WorkbookError::NoSheet { sheets, .. }) => sheets,
        _ => Vec::new(),
    }
}

/// The kind of workbook a file is, as the engine's reader tells them apart: the old format of
/// Excel by its first bytes, an OpenDocument spreadsheet by its name, and any other file named
/// as an Excel workbook. `None` for a file that is not named as a workbook.
fn workbook_kind(path: &str, bytes: &[u8]) -> Option<zeff_columns::workbook::Kind> {
    use zeff_columns::workbook::Kind;
    match extension_of(path).as_str() {
        "ods" => Some(Kind::Ods),
        "xlsx" | "xlsm" | "xls" => {
            Some(if bytes.starts_with(b"\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1") {
                Kind::Xls
            } else {
                Kind::Xlsx
            })
        }
        _ => None,
    }
}

/// The first line of what the engine said: the message itself, without its place and help.
fn first_line(said: &str) -> &str {
    said.lines().next().unwrap_or(said)
}

impl Host {
    /// A project called `name`, pinned to this engine, with nothing in it yet.
    pub fn new(name: &str) -> Host {
        let fs = Recording::new();
        fs.add_file(
            format!("{ROOT}/zeff.toml"),
            format!(
                "[project]\nname = {}\nzeff = \"{}\"\nedition = \"preview\"\n",
                json_string(name),
                zeff_engine::VERSION
            ),
        );
        Host {
            fs,
            language: RefCell::new(zeff_lsp::Server::new()),
            frames: RefCell::default(),
            last: RefCell::default(),
            prints: RefCell::default(),
            plots: RefCell::default(),
            runs: Cell::new(0),
            plots_budget: Cell::new(None),
            budget: Cell::new(None),
            kept_from: Cell::new(None),
            plain: Cell::new(false),
            filtered: RefCell::default(),
            kept: RefCell::default(),
            bars: RefCell::default(),
        }
    }

    /// The session of an example of Help (Zemp Lite 0.3, step 8; open decision #211): a
    /// project of its own in memory, which is the engine's own project for the examples of
    /// its pages, made as `zeff_engine::examples::fixture_project` makes it: called
    /// `examples`, with the small files the pages read under `data/` and the clock of the
    /// examples (1 November 2026, 09:30), so that an example prints here what its page says.
    /// It sees the datasets the engine ships and nothing of a reader's project: no frame, no
    /// name, no file. What an example writes is written into this session's own memory, and
    /// is gone with it. An example is run as [`EXAMPLES_SCRIPT`], the name the engine's pages
    /// were made under. Its runs use no result cache (release 0.5, step 27): an example is a
    /// few lines, run to be read, and prints as its page says each time.
    pub fn examples() -> Host {
        let host = Host::new("examples");
        host.plain.set(true);
        host.fs.set_clock(zeff_engine::examples::EXAMPLES_CLOCK);
        for (name, bytes) in zeff_engine::examples::FIXTURE_FILES {
            host.fs.add_file(format!("{ROOT}/data/{name}"), bytes);
        }
        host
    }

    /// The project as the engine opens it; or, where its `zeff.toml` cannot be read, what the
    /// engine says of it, as the command line writes it, with the exit code the command line
    /// ends with (release 0.5, step 28; Zemp Desktop's point 14): a file that is not there
    /// (Z0709), one that is no TOML (Z0712), one without what a project file needs (Z0713),
    /// an edition this engine does not know (Z0706, exit code 4), each with the place in the
    /// file the engine means and what to do. Until then the host said one sentence of its
    /// own for all of them.
    fn opened(&self) -> Result<Project, (String, i32)> {
        use zeff_engine::project::{MANIFEST, OpenError, exit_code, not_in_project};
        match Project::open(&self.fs, Path::new(ROOT)) {
            Ok(project) => Ok(project),
            Err(OpenError::NotInProject) => {
                let said = not_in_project();
                Err((said.render(&Sources::new()), exit_code(&[&said])))
            }
            // The file is there and is no text: the command line's sentence, with the file
            // by its name in the project and not by its place on a disk.
            Err(OpenError::Unreadable { message, .. }) => {
                Err((format!("error: cannot read {MANIFEST}: {message}\n"), 1))
            }
            Err(OpenError::Invalid { text, diagnostics }) => {
                let mut sources = Sources::new();
                sources.add(Source::new(MANIFEST, text));
                let all: Vec<&Diagnostic> = diagnostics.iter().collect();
                let said: Vec<String> = all.iter().map(|one| one.render(&sources)).collect();
                Err((said.join("\n"), exit_code(&all)))
            }
        }
    }

    /// Read the time from `source` whenever a run asks for it: microseconds since 1970-01-01
    /// 00:00:00 of the local wall clock, with no zone, as section 3.8 of the Language
    /// Reference defines what `today()` and `now()` read and as the command line gives it
    /// (release 0.5, step 5). The engine never reads a clock itself, so a host never given
    /// one has none, and `today()`, `now()` and `timer(…)` then end a run as a fault of the
    /// engine (Z9001), which a reader's project did from Zemp Lite 0.1 to 0.4.1. The session
    /// of Help's examples is given none: it keeps its fixed clock ([`Host::examples`]).
    pub fn read_clock_from(&self, source: fn() -> Option<i64>) {
        self.fs.read_clock_from(source);
    }

    /// Fix the time, in the same count: for a host with no clock of its own, as in a test.
    pub fn set_clock(&self, micros: i64) {
        self.fs.set_clock(micros);
    }

    /// Put a file into the project, by its path from the project's folder; a file of that
    /// path is replaced. `false` for a path that would leave the project, which is not put.
    pub fn add_file(&self, path: &str, bytes: &[u8]) -> bool {
        match inside(path) {
            Some(place) => {
                self.fs.add_file(place, bytes);
                true
            }
            None => false,
        }
    }

    /// Forget a file of the project, or a folder with all it holds, by its path from the
    /// project's folder: the reader renamed, moved or deleted it in the project, and it must
    /// be gone from the engine's copy too. The frames of the last run are kept. Whether there
    /// was one to forget; `false` also for a path that would leave the project, and for the
    /// manifest, without which there is no project. The plots kept of a script that is gone,
    /// or that lay in a folder that is, go with it (open decision #298, point 4).
    pub fn remove(&self, path: &str) -> bool {
        let gone = path.trim_matches('/');
        self.plots
            .borrow_mut()
            .retain(|kept| kept.script != gone && !kept.script.starts_with(&format!("{gone}/")));
        match inside(path) {
            Some(place) if place != Path::new(ROOT).join("zeff.toml") => self.fs.forget(&place),
            _ => false,
        }
    }

    /// A file of the project as its bytes, by its path from the project's folder: one the
    /// interface put in, or one a run wrote. `None` where there is no such file, and for a
    /// path that would leave the project.
    pub fn file(&self, path: &str) -> Option<Vec<u8>> {
        let place = inside(path)?;
        if !self.fs.is_file(&place) {
            return None;
        }
        self.fs.read(&place).ok()
    }

    /// A frame of the last run as the bytes of an Arrow stream, with its column types, labels
    /// and categories (Engine Specification, section 8.3, point 5), or `None` where no
    /// binding of that name held a frame.
    pub fn frame(&self, name: &str) -> Option<Vec<u8>> {
        let frames = self.frames.borrow();
        let (_, frame) = frames.iter().find(|(bound, _)| bound == name)?;
        zeff_columns::write_ipc(&frame.table).ok()
    }

    /// Give the host the memory a run may use, in bytes (Zemp Lite 0.5, step 7; Zemp
    /// Desktop's point 9): a run, a filter of rows and a report are then judged against it
    /// alike, in place of the browser's default, which is reckoned from the size of the
    /// device and never above what a browser's tab is given. A project's own `memory` still
    /// comes first, as it does in a browser. `None` takes the budget back. A browser gives
    /// none; a program that runs the host natively, on a machine whose memory it knows, does.
    pub fn give_budget(&self, bytes: Option<u64>) {
        self.budget.set(bytes);
    }

    /// The budget of a project that names no `memory` of its own: the one the host was given,
    /// or the browser's default for a device of `device_bytes`.
    fn budget(&self, device_bytes: Option<u64>) -> u64 {
        self.budget
            .get()
            .unwrap_or_else(|| default_budget(device_bytes))
    }

    /// A statement that took less than this many microseconds is not kept in the result
    /// cache; the engine's own figure for a browser unless one was given
    /// ([`Host::keep_results_from`]).
    fn kept_from(&self) -> i64 {
        self.kept_from.get().unwrap_or(zeff_web::KEPT_FROM_US)
    }

    /// Keep in the result cache every statement that took `micros` microseconds or more, in
    /// place of the engine's ten thousandths of a second; `None` goes back to the engine's.
    /// With 0 every result the cache can hold is kept, whatever it took and with no clock at
    /// all: it is how a test has a second run read everything it can from the cache.
    pub fn keep_results_from(&self, micros: Option<i64>) {
        self.kept_from.set(micros);
    }

    /// How a script of `project` is run here (release 0.5, step 27; open decision #424): what
    /// [`Host::run`] runs under and what [`Host::standing`] asks under, so that a key made
    /// without a run is the key the run makes.
    ///
    /// The results of the statements are kept in the project's cache, in the worker's own
    /// memory, and a later run reads from it each binding that printed nothing, where its
    /// statement and all it rests on are as they were. A statement that prints or draws is
    /// run again, since the interface is given the values it prints and the plots it makes
    /// (`zeff_engine::run::run_script_showing`). The cache may take the project's own
    /// `cache`, or one part in [`zeff_web::CACHE_SHARE`] of the memory budget, the least
    /// recently used going first. `fresh` reads no kept result, hashes every file again and
    /// parses every import again, as `zeff run --fresh` does; what the run computes is kept
    /// in the place of what was.
    ///
    /// The build is named in every key by the commit of Zeff the worker is built from. The
    /// engine's own host for the browser has an interface name a build from source, "since
    /// its code changes while its version stands". The code that computes a result here is
    /// the engine's at one commit, whatever else of the worker changes, so the commit says
    /// what the engine is. A name that changed with every build of the app would mark every
    /// result of a project as no longer standing each time the app is brought up to date.
    fn run_options(
        &self,
        project: &Project,
        device_bytes: Option<u64>,
        width: usize,
        fresh: bool,
    ) -> RunOptions {
        let defaults = RunOptions::default();
        if self.plain.get() {
            // The session of Help's examples: as every run was until release 0.5.
            return RunOptions {
                memory: match project.manifest.memory {
                    Some(_) => None,
                    None => Some(self.budget(device_bytes)),
                },
                width: if width == 0 { defaults.width } else { width },
                ..defaults
            };
        }
        let budget = project
            .manifest
            .memory
            .as_deref()
            .and_then(zeff_engine::budget::parse_size)
            .unwrap_or_else(|| self.budget(device_bytes));
        let room = project
            .manifest
            .cache
            .as_deref()
            .and_then(zeff_engine::budget::parse_size)
            .unwrap_or(budget / zeff_web::CACHE_SHARE);
        RunOptions {
            // The project's own `memory` comes first; without one the host has the budget it
            // was given, or the browser's default.
            memory: match project.manifest.memory {
                Some(_) => None,
                None => Some(self.budget(device_bytes)),
            },
            width: if width == 0 { defaults.width } else { width },
            // Each statement is told with the hash of its result and the key it is known by,
            // as a run of `zeff run` tells it: the record of a recorded run has them, and a
            // result is kept in the cache with its hash.
            hash_results: true,
            result_keys: true,
            results: Some(zeff_engine::run::ResultUse {
                fresh,
                from_us: self.kept_from(),
            }),
            build: Some(format!("{} web {ENGINE_COMMIT}", zeff_web::build().build)),
            cache: Some(room),
            fresh,
            ..defaults
        }
    }

    /// Whether each statement's result still stands (open decision #175, C3; release 0.5,
    /// step 27): for the text of `script` as it stands and without a run, each statement
    /// with its key, whether what the script's last recorded output shows of it is still the
    /// result of the code, whether a run would read it from the cache, and where it does not
    /// stand, why, as a line of JSON of type `standing`
    /// (`zeff_engine::standing::standing`). `width` is the width the run whose output is
    /// judged was printed at, since the width is part of how a run is asked for. Where the
    /// project or the engine's functions cannot be read, or the text does not check, the
    /// answer has `checked` false and no statement.
    pub fn standing(
        &self,
        script: &str,
        text: &str,
        device_bytes: Option<u64>,
        width: usize,
    ) -> String {
        use zeff_engine::result_schema::json::Json;
        let unchecked = || {
            Json::object(vec![
                ("type", Json::text("standing")),
                ("script", Json::text(script)),
                ("checked", Json::Bool(false)),
                ("run", Json::Null),
                ("statements", Json::Array(Vec::new())),
            ])
            .line()
        };
        let Ok(project) = Project::open(&self.fs, Path::new(ROOT)) else {
            return unchecked();
        };
        if another_engine(&project).is_some() {
            return unchecked();
        }
        let Ok(registry) = zeff_engine::registry::registry() else {
            return unchecked();
        };
        let options = self.run_options(&project, device_bytes, width, false);
        zeff_engine::standing::standing(&self.fs, &project, script, text, registry, &options, true)
            .line()
    }

    /// Run the text of `script` (its path in the project). `tell` is given each event as a
    /// line of JSON while the run goes; `cancelled` is asked before each step. The budget is
    /// the project's `memory`, or the one the host was given ([`Host::give_budget`]), or the
    /// browser's default for a device of `asked.device_bytes`.
    /// Tables and frames are printed at `asked.width` characters, or at the engine's 118
    /// where it is 0. With `asked.only`, only the statements that begin on those lines run, in
    /// the order of the script, and the outcome lists them alone. What comes back is the outcome, as a line of
    /// JSON of type `done`.
    ///
    /// The plots the run made are kept as those of its script's latest run, beside the plots
    /// of every other script's (open decision #298), within a budget (see
    /// [`Host::keep_plots`]). A run made aside (`asked.aside`) keeps its plots and nothing
    /// else: the frames, the prints and the text the host holds as its last run's are left as
    /// they were, and the outcome lists no frame. It is how an interface brings back the
    /// plots of a script that is not the one its page shows the results of (they were let go
    /// for the budget, or the worker was started afresh) without taking that page's frames
    /// and prints from under it.
    ///
    /// A run asked to be recorded (`asked.record`; release 0.5, step 24) leaves its record in
    /// the project as a run of `zeff run` does, `.zeff/runs/<id>/run.json`, with what each
    /// statement printed and said beside it (`zeff_engine::run_output`), and the outcome
    /// names the files of the record written and those of earlier runs let go, for the
    /// interface to keep in the project it stores. Only a whole run of a script is recorded,
    /// and none made aside: the statements an interface asks after a script for its own
    /// screens are no runs of the reader's. A project that cannot be written keeps none, and
    /// the run is told all the same.
    ///
    /// Every run here reads from the result cache and keeps in it (release 0.5, step 27; see
    /// [`Host::run_options`]), and each statement of the outcome says whether its result
    /// came from the cache (`cached`). A run asked to be fresh (`asked.fresh`) reads nothing
    /// kept.
    pub fn run(
        &self,
        script: &str,
        text: &str,
        asked: &Asked<'_>,
        cancelled: fn() -> bool,
        tell: &dyn Fn(&str),
    ) -> String {
        let Asked {
            device_bytes,
            width,
            only: chosen,
            aside,
            record,
            fresh,
        } = *asked;
        let recorded = record && !aside && chosen.is_none();
        // What this run writes is noted from here (see [`Recording`]).
        self.fs.begin();
        // The last run is let go as this one begins (release 0.5, step 28; Zemp Desktop's
        // point 16): its frames, what it printed, the viewer's filter and the plots of this
        // script's run before. Until then they were kept until this run had ended, so a
        // script within the budget, run twice, came to two runs' worth at its peak. A run
        // made aside leaves all of it as it was.
        if !aside {
            self.frames.borrow_mut().clear();
            self.prints.borrow_mut().clear();
            self.filtered.borrow_mut().take();
            self.kept.borrow_mut().take();
            self.bars.borrow_mut().take();
            self.plots.borrow_mut().retain(|kept| kept.script != script);
        }
        // A run of chosen statements runs the text with the others blanked (see [`only`]).
        let blanked;
        let text = match chosen {
            Some(lines) => {
                blanked = only(script, text, lines);
                blanked.as_str()
            }
            None => text,
        };
        let project = match self.opened() {
            Ok(project) => project,
            Err((said, exit_code)) => {
                self.plots.borrow_mut().retain(|kept| kept.script != script);
                // Told as what the engine's check says before the first statement is told.
                tell(&format!(
                    "{{\"type\": \"output\", \"stdout\": \"\", \"stderr\": {}}}",
                    json_string(&said)
                ));
                return self.done(script, aside, exit_code, "", &said, "[]");
            }
        };
        if let Some(said) = another_engine(&project) {
            self.plots.borrow_mut().retain(|kept| kept.script != script);
            // Told as the engine tells what its check says before the first statement, so
            // that the interface has it as a run the engine refused.
            tell(&format!(
                "{{\"type\": \"output\", \"stdout\": \"\", \"stderr\": {}}}",
                json_string(&said)
            ));
            return self.done(script, aside, 4, "", &said, "[]");
        }
        let options = self.run_options(&project, device_bytes, width, fresh);
        let control = Control::asking(cancelled);
        let listener = |event: &Event| tell(&event_json(event));
        let (outcome, showing) = run_script_showing(
            &self.fs,
            &project,
            script,
            text,
            &options,
            &control,
            Some(&listener),
        );
        let (each, bound) = self.each(&project, script, text, &outcome.output);
        if recorded && let Ok(registry) = zeff_engine::registry::registry() {
            let (mut record, facts) = zeff_engine::run_record::Record::with_facts(
                &self.fs,
                &project,
                script,
                text,
                &outcome,
                &options,
                zeff_web::build(),
                registry,
            );
            if zeff_engine::run_record::keep(&self.fs, &project.root, &mut record).is_ok() {
                let _ = zeff_engine::run_output::keep(
                    &self.fs,
                    &project.root,
                    &record,
                    &facts,
                    &zeff_engine::run::setting_of(&project, script, &options),
                );
            }
        }
        // A run aside of chosen statements alone (the console's answers before ↵ and those it
        // keeps in view; release 0.5, step 33) leaves the plots of its script too.
        if !(aside && chosen.is_some()) {
            self.keep_plots(script, text, showing.plots, self.budget(device_bytes));
        }
        if !aside {
            // The frames the statements of the script bind. The engine gives with them the
            // frames bound inside a function of the script that was called, which no
            // statement after the script can name; and it gives those only where the call
            // was computed, not where its result was read from the cache. So they are left
            // out, and a second run lists the frames a first lists (release 0.5, step 27).
            *self.frames.borrow_mut() = match &bound {
                Some(bound) => showing
                    .frames
                    .into_iter()
                    .filter(|(name, _)| bound.contains(name))
                    .collect(),
                None => showing.frames,
            };
            *self.prints.borrow_mut() = outcome
                .output
                .statements
                .iter()
                .zip(showing.prints)
                .map(|(statement, shown)| (statement.line, statement.stdout.clone(), shown))
                .collect();
            *self.last.borrow_mut() = Some((script.to_string(), text.to_string()));
        }
        self.done(
            script,
            aside,
            outcome.exit_code,
            &outcome.output.stdout,
            &outcome.output.stderr,
            &each,
        )
    }

    /// Keep the plots a run of `script` made as those of the script's latest run, in place of
    /// those of its run before, and let go what the budget does not hold (open decision #298:
    /// "what is let go first when it is reached, is the build's to decide and record").
    ///
    /// The budget is a quarter of the memory budget a browser gives a run by default on this
    /// device (`memory`: the smaller of 3.5 GB and half the device's memory), or of the budget
    /// the host was given ([`Host::give_budget`]), whatever the project's own `memory` says,
    /// by the measure of [`held_by`]. Where the plots
    /// kept of all the scripts come to more, the plots of the script whose latest run is the
    /// oldest are let go first, then the next oldest, and so on until what is kept is within
    /// it; the plots of the run just made are never let go, whatever they come to. A script
    /// whose plots were let go is as one whose text the host has not run: asked for one of
    /// its figures, the host says so (`ran` false), and a run of that text brings them back.
    fn keep_plots(&self, script: &str, text: &str, plots: Vec<PlotMade>, memory: u64) {
        let run = self.runs.get() + 1;
        self.runs.set(run);
        let mut kept = self.plots.borrow_mut();
        kept.retain(|one| one.script != script);
        kept.push(KeptPlots {
            script: script.to_string(),
            text: text.to_string(),
            plots,
            run,
        });
        let budget = self.plots_budget.get().unwrap_or(memory / KEPT_SHARE);
        while kept.len() > 1 && held_by(kept.iter()) > budget {
            // The oldest of those that are not the run just made, which stands last.
            let oldest = kept[..kept.len() - 1]
                .iter()
                .enumerate()
                .min_by_key(|(_, one)| one.run)
                .map(|(at, _)| at);
            match oldest {
                Some(at) => {
                    kept.remove(at);
                }
                None => break,
            }
        }
    }

    /// Set the budget of the plots kept, by the measure of [`held_by`], in place of the share
    /// of the run's memory budget: for a test of what is let go first.
    pub fn set_plots_budget(&self, bytes: Option<u64>) {
        self.plots_budget.set(bytes);
    }

    /// What the plots kept hold, by the measure of the budget (see [`held_by`]).
    pub fn plots_held(&self) -> u64 {
        held_by(self.plots.borrow().iter())
    }

    /// The scripts whose plots the host keeps, in the order of their latest runs, the oldest
    /// first.
    pub fn plots_kept(&self) -> Vec<String> {
        let mut kept: Vec<(u64, String)> = self
            .plots
            .borrow()
            .iter()
            .map(|one| (one.run, one.script.clone()))
            .collect();
        kept.sort();
        kept.into_iter().map(|(_, script)| script).collect()
    }

    /// Whether the engine's last run was of this text: the text itself, or the text with lines
    /// after it (a line of the console, or the run the interface makes of a script with
    /// `export`s added, whose statements stand on the same lines). What the run kept (its
    /// prints, its plots) is then the page's; after a run of some statements alone, or in a
    /// project opened afresh, it is not.
    fn holds(&self, script: &str, text: &str) -> bool {
        match self.last.borrow().as_ref() {
            Some((ran, kept)) => ran == script && kept.starts_with(text),
            None => false,
        }
    }

    /// The plot the statement on `line` of the last run made, as an SVG on a page `width` by
    /// `height` millimetres, without a new run (open decision #197; Zemp Specification,
    /// section 7, "Redraw to fit"): the engine's own layout and writer, those of `export`, so
    /// that at a size it is, byte for byte, the file `export(..., size: [width, height])`
    /// writes; the millimetres become points as `export` makes them (72 to the inch of 25.4,
    /// multiplied before divided). The plot has the theme its script gave it, and the form of
    /// that theme, light or dark, its script gave it (Zeff 0.10.0, open decision #349): the
    /// engine's `svg_at` is asked for neither. It is [`Host::plot_shown`] with no form of
    /// `screen` asked for.
    pub fn plot_svg(&self, script: &str, text: &str, line: u32, width: f64, height: f64) -> String {
        self.plot_shown(script, text, line, width, height, None)
    }

    /// The plot the statement on `line` of the last run made, as the viewer shows it (open
    /// decision #349, point 4; Zemp Lite 0.4, step 5): with `screen` naming a form, `light`
    /// or `dark`, a plot whose script names no theme is laid out in the theme `screen` in
    /// that form, and a plot whose script names a theme in that theme, as its script has it;
    /// with no `screen`, every plot in its own theme, `journal` where its script names none,
    /// as `export` writes it. Nothing is run: the plot the engine kept is laid out again, so
    /// that an interface turns from light to dark and back by asking twice. In `screen` the
    /// figure is, byte for byte, the file `.theme(screen, mode: <form>).export(..., size:)`
    /// writes for the same plot.
    ///
    /// A line of JSON of type `plot`: with `svg`, the figure, `theme` the theme it is drawn
    /// in, `dark` whether in that theme's dark form, and `themed` whether its script names a
    /// theme; or with `svg` null and `message`, the engine's words where it will not draw the
    /// plot at that size (`of_size` says whether the size is at fault, as a pane too small
    /// for the labels, or the plot); or with `held` false, where the engine does not hold a
    /// plot for that statement of this text. `ran` says which of the two it is: false where
    /// the engine's last run was not of this text (see [`Host::holds`]), so that a run of it
    /// would bring the plot; true where it was and the statement gave no plot of its own (as
    /// a list of plots), which the interface draws as it did before this was there, by a run
    /// with an `export`. A line of type `error` where `screen` names no form.
    pub fn plot_shown(
        &self,
        script: &str,
        text: &str,
        line: u32,
        width: f64,
        height: f64,
        screen: Option<&str>,
    ) -> String {
        self.plot_drawn(script, text, line, (width, height), screen, None)
    }

    /// [`Host::plot_shown`] under a view (open decision #350, points 3, 4 and 7; release
    /// 0.5, step 15): within limits along its axes, the other axis fitted where asked, and
    /// without the groups whose keys of a legend are switched off. `view` is a JSON object
    /// with any of `x` and `y`, each the two limits of an axis in its own units (on an axis
    /// of dates, microseconds since 1970-01-01 00:00:00 UTC), `fit`, and `hidden`, a list
    /// of keys, each with its `scale` and its `place` on it from 1. The limits act as
    /// `scale_x(limits:)` and `scale_y(limits:)` do, and nothing is computed again.
    ///
    /// The answer of [`Host::plot_shown`], and with a figure its `frame`: where each panel
    /// and each key of a legend stands on the page, in points from its top left corner,
    /// the two scales of each panel with their limits, and the limits the view set
    /// (`zeff_plot::figure::Seen::frame`). A view of `{}` gives the plot as it is, byte for
    /// byte the figure of [`Host::plot_shown`], with its frame. A line of type `error`
    /// where the text is no view, and a `message` in the engine's words where the plot
    /// cannot be viewed so.
    pub fn plot_seen(
        &self,
        script: &str,
        text: &str,
        line: u32,
        size: (f64, f64),
        screen: Option<&str>,
        view: &str,
    ) -> String {
        match seen::asked(view) {
            Ok(asked) => self.plot_drawn(script, text, line, size, screen, Some(&asked)),
            Err(why) => format!(
                "{{\"type\": \"error\", \"message\": {}}}",
                json_string(&why)
            ),
        }
    }

    /// The scene of the plot the statement on `line` of the last run made, under a view
    /// ([`Host::plot_seen`]): the scales with their breaks and labels, the panels, and
    /// every layer's marks in the units of the data, each with the row it is drawn from and
    /// what more it stands for, as the engine's own JSON of a scene. It is what the viewer
    /// reads the values under the pointer from (open decision #350, point 2), so that no
    /// number it shows is worked out by the interface. A line of JSON of type `scene`:
    /// with `scene`, and `jitter`, for each layer the script wrote whether it spreads its
    /// marks at random, in the order of the script's layers; or with `held` false as
    /// [`Host::plot_shown`] has it, or with `scene` null and the engine's `message`; of
    /// type `error` where the text is no view.
    pub fn plot_scene(&self, script: &str, text: &str, line: u32, view: &str) -> String {
        let view = match seen::view_of(view) {
            Ok(view) => view,
            Err(why) => {
                return format!(
                    "{{\"type\": \"error\", \"message\": {}}}",
                    json_string(&why)
                );
            }
        };
        let none = |ran: bool| {
            format!(
                "{{\"type\": \"scene\", \"line\": {line}, \"ran\": {ran}, \"held\": false, \"scene\": null, \"message\": \"\"}}"
            )
        };
        let kept = self.plots.borrow();
        let Some(of_script) = kept
            .iter()
            .find(|one| one.script == script && one.text.starts_with(text))
        else {
            return none(false);
        };
        let Some(made) = of_script.plots.iter().find(|made| made.line == line) else {
            return none(true);
        };
        // Which layers the script spreads at random (`jitter:`): the scene gives a mark's
        // place as it is drawn, so the place of such a mark is not the value of its row.
        let jitter: Vec<String> = made
            .plot
            .layers
            .iter()
            .map(|layer| (layer.jitter > 0.0 && layer.jitter.is_finite()).to_string())
            .collect();
        match zeff_plot::figure::scene_seen(&made.plot, &view) {
            Ok(scene) => format!(
                "{{\"type\": \"scene\", \"line\": {line}, \"ran\": true, \"held\": true, \"scene\": {scene}, \"jitter\": [{}], \"message\": \"\"}}",
                jitter.join(", ")
            ),
            Err(why) => format!(
                "{{\"type\": \"scene\", \"line\": {line}, \"ran\": true, \"held\": true, \"scene\": null, \"message\": {}}}",
                json_string(&why)
            ),
        }
    }

    /// What a script adds to the statement of a plot to draw it under a view, as **Save** in
    /// the viewer writes it (open decision #350, point 5; release 0.5, step 18): the calls
    /// after the plot, and the conditions its rows are kept by where groups are hidden
    /// ([`writes::Writes`]). Nothing is run. A line of JSON of type `writes`: with `held`
    /// false as [`Host::plot_shown`] has it, or with `message` in the engine's words where
    /// the plot cannot be viewed so, and none of the members of `Writes` in either; of type
    /// `error` where the text is no view.
    pub fn plot_writes(&self, script: &str, text: &str, line: u32, view: &str) -> String {
        let view = match seen::asked(view) {
            Ok(asked) => asked.view,
            Err(why) => {
                return format!(
                    "{{\"type\": \"error\", \"message\": {}}}",
                    json_string(&why)
                );
            }
        };
        let none = |ran: bool| {
            format!(
                "{{\"type\": \"writes\", \"line\": {line}, \"ran\": {ran}, \"held\": false, \"message\": \"\"}}"
            )
        };
        let kept = self.plots.borrow();
        let Some(of_script) = kept
            .iter()
            .find(|one| one.script == script && one.text.starts_with(text))
        else {
            return none(false);
        };
        let Some(made) = of_script.plots.iter().find(|made| made.line == line) else {
            return none(true);
        };
        match writes::writes(&made.plot, &view) {
            Ok(writes) => format!(
                "{{\"type\": \"writes\", \"line\": {line}, \"ran\": true, \"held\": true, {}, \"message\": \"\"}}",
                writes.json()
            ),
            Err(why) => format!(
                "{{\"type\": \"writes\", \"line\": {line}, \"ran\": true, \"held\": true, \"message\": {}}}",
                json_string(&why)
            ),
        }
    }

    fn plot_drawn(
        &self,
        script: &str,
        text: &str,
        line: u32,
        (width, height): (f64, f64),
        screen: Option<&str>,
        view: Option<&seen::Asked>,
    ) -> String {
        use zeff_core::value::{ThemeMode, ThemeName};
        let form = match screen {
            None => None,
            Some(name) => match ThemeMode::named(name) {
                Some(form) => Some(form),
                None => {
                    return format!(
                        "{{\"type\": \"error\", \"message\": {}}}",
                        json_string(&format!(
                            "`{name}` is no form of the theme `screen`: `light` or `dark`"
                        ))
                    );
                }
            },
        };
        let none = |ran: bool| {
            format!(
                "{{\"type\": \"plot\", \"line\": {line}, \"ran\": {ran}, \"held\": false, \"svg\": null, \"message\": \"\", \"of_size\": false}}"
            )
        };
        // The plots of this script's latest run, where that run was of this text: the text
        // itself, or the text with lines after it (see [`Host::holds`]).
        let kept = self.plots.borrow();
        let Some(of_script) = kept
            .iter()
            .find(|one| one.script == script && one.text.starts_with(text))
        else {
            return none(false);
        };
        let Some(made) = of_script.plots.iter().find(|made| made.line == line) else {
            return none(true);
        };
        // The theme and the form asked of the engine: `screen` in the form given for a plot
        // whose script names no theme, and neither for any other, which is then its own.
        let (theme, mode) = match form {
            Some(form) if !made.plot.themed => (Some(ThemeName::Screen), Some(form)),
            _ => (None, None),
        };
        let drawn_by = theme.unwrap_or(made.plot.theme.name);
        let drawn_in = mode.unwrap_or(made.plot.theme.mode);
        let about = format!(
            "\"theme\": {}, \"dark\": {}, \"themed\": {}",
            json_string(drawn_by.name()),
            drawn_in == ThemeMode::Dark,
            made.plot.themed
        );
        let points = |millimetres: f64| millimetres * 72.0 / 25.4;
        // A diagram whose nodes the view places is the plot with those places in the room
        // of its own (open decision #350, point 8): the engine lays it out as it lays out
        // a script that writes them.
        let placed = match view {
            Some(seen::Asked { at: Some(at), .. }) => match graph::moved(&made.plot, at) {
                Ok(placed) => Some(placed),
                Err(why) => {
                    return format!(
                        "{{\"type\": \"error\", \"message\": {}}}",
                        json_string(&why)
                    );
                }
            },
            _ => None,
        };
        let shown = placed.as_ref().unwrap_or(&made.plot);
        let drawn = match view {
            None => zeff_plot::figure::svg_at(shown, points(width), points(height), theme, mode)
                .map(|svg| (svg, None)),
            Some(asked) => zeff_plot::figure::seen_at(
                shown,
                &asked.view,
                points(width),
                points(height),
                theme,
                mode,
            )
            .map(|seen| (seen.svg, Some(seen.frame))),
        };
        match drawn {
            Ok((svg, frame)) => format!(
                "{{\"type\": \"plot\", \"line\": {line}, \"ran\": true, \"held\": true, {about}, \"svg\": {}{}{}, \"message\": \"\", \"of_size\": false}}",
                json_string(&svg),
                frame
                    .as_ref()
                    .map_or(String::new(), |frame| format!(", \"frame\": {frame}")),
                // Where a diagram stands on its page, for a figure that answers the pointer.
                frame
                    .and_then(|_| {
                        graph::stands(
                            &made.plot,
                            shown,
                            (points(width), points(height)),
                            theme,
                            mode,
                        )
                    })
                    .map_or(String::new(), |graph| format!(", \"graph\": {graph}"))
            ),
            Err(problem) => format!(
                "{{\"type\": \"plot\", \"line\": {line}, \"ran\": true, \"held\": true, {about}, \"svg\": null, \"message\": {}, \"of_size\": {}}}",
                json_string(&problem.message),
                problem.of_size
            ),
        }
    }

    /// What each statement of the last run printed, made again at `width` characters without a
    /// new run (open decision #175, C6; Zemp Specification, section 5, the opened result):
    /// every frame and table it printed wraps at that width, and everything else is as it
    /// was. The text of each is what `zeff run --width <width>` prints for that statement,
    /// character for character, by the engine's own `printed_at`.
    ///
    /// The prints the engine holds are those of its last run, and are given only where that
    /// run was of this text: the text itself, or the text with lines after it (a run the
    /// interface made of the same script to draw its figures, whose statements stand on the
    /// same lines). Where it was another (a run of some statements alone, a console line, a
    /// project opened afresh), `statements` is `null`, and the interface runs the text again
    /// as it did before this was there. A line of JSON of type `printed`, or of type `error`
    /// for a width under 40.
    pub fn printed_at(&self, script: &str, text: &str, width: usize) -> String {
        if width < NARROWEST {
            return format!(
                "{{\"type\": \"error\", \"message\": {}}}",
                json_string(&format!(
                    "a print is at least {NARROWEST} characters wide, and {width} was asked for"
                ))
            );
        }
        if !self.holds(script, text) {
            return format!("{{\"type\": \"printed\", \"width\": {width}, \"statements\": null}}");
        }
        let listed: Vec<String> = self
            .prints
            .borrow()
            .iter()
            .map(|(line, stdout, shown)| {
                format!(
                    "{{\"line\": {line}, \"stdout\": {}}}",
                    json_string(&zeff_core::runtime::printed_at(stdout, shown, width))
                )
            })
            .collect();
        format!(
            "{{\"type\": \"printed\", \"width\": {width}, \"statements\": [{}]}}",
            listed.join(", ")
        )
    }

    /// Rows of a frame of the last run, for the data viewer (#75): the frame's header line as
    /// the engine prints it (`wages · 18,412 rows × 11 variables`); each variable with its type,
    /// its label, its count of missing values, how its cells line up, the small distribution
    /// of its header and, for a whole-number variable of few values, its codes; how many rows
    /// the view keeps; and the rows of the view from `offset`, at most `limit` of them, each
    /// cell written as the engine prints it (a labelled value by its label, a date in ISO form,
    /// a missing value `NA`). The view (see [`Shown`]) is the frame, or the frame kept to the
    /// rows of the last [`Host::filter`], put in order by a variable as `data.sort` puts it and
    /// kept to the rows a search finds. As a line of JSON of type `rows`, or of type `error`
    /// where no binding of the last run held a frame of that name or the sort cannot be made.
    pub fn rows(&self, name: &str, offset: usize, limit: usize, shown: &Shown<'_>) -> String {
        let error = |message: &str| {
            format!(
                "{{\"type\": \"error\", \"message\": {}}}",
                json_string(message)
            )
        };
        let frames = self.frames.borrow();
        let Some((_, frame)) = frames.iter().rev().find(|(bound, _)| bound == name) else {
            return error(&format!("no frame called `{name}` in the last run"));
        };
        let filtered = self.filtered.borrow();
        let (table, condition) = match filtered.as_ref() {
            Some((of, condition, kept)) if shown.filtered && of == name => {
                (&kept.table, condition.as_str())
            }
            _ => (&frame.table, ""),
        };
        let key = format!(
            "{name}\u{0}{condition}\u{0}{:?}\u{0}{}",
            shown.sort, shown.search
        );
        if self
            .kept
            .borrow()
            .as_ref()
            .is_none_or(|(made, _)| *made != key)
        {
            let rows = match view::order(table, shown.sort) {
                Ok(rows) => view::found(table, rows, shown.search),
                Err(message) => return error(&message),
            };
            *self.kept.borrow_mut() = Some((key, rows));
        }
        let base = format!("{name}\u{0}{condition}");
        if self
            .bars
            .borrow()
            .as_ref()
            .is_none_or(|(made, _)| *made != base)
        {
            let drawn = table
                .columns()
                .map(|(_, column)| view::bars(column))
                .collect();
            *self.bars.borrow_mut() = Some((base, drawn));
        }
        let kept = self.kept.borrow();
        let rows_kept = kept.as_ref().map_or(&[][..], |(_, rows)| rows.as_slice());
        let bars = self.bars.borrow();
        let drawn = bars.as_ref().map_or(&[][..], |(_, drawn)| drawn.as_slice());
        let mut variables = Vec::new();
        let mut columns = Vec::new();
        for (index, (variable, column)) in table.columns().enumerate() {
            let right = matches!(
                zeff_core::display::column_alignment(column),
                zeff_core::value::Align::Right
            );
            variables.push(format!(
                "{{\"name\": {}, \"type\": {}, \"label\": {}, \"unit\": {}, \"measure\": {}, \"ordered\": {}, \"missing\": {}, \"right\": {right}, \"contrast\": {}, \"bars\": {}, \"codes\": {}{}}}",
                json_string(variable),
                json_string(column.ty().name()),
                json_string(column.metadata().get(zeff_columns::MetadataKey::Label).unwrap_or("")),
                // The unit and the measure the data carries (Language Reference, section 4.3),
                // empty where it carries none; and whether a category's levels are in an order.
                json_string(column.metadata().get(zeff_columns::MetadataKey::Unit).unwrap_or("")),
                json_string(
                    column
                        .metadata()
                        .get(zeff_columns::MetadataKey::Measure)
                        .unwrap_or("")
                ),
                column.is_ordered(),
                column.n_missing(),
                column
                    .contrast()
                    .map_or("null".to_string(), |contrast| json_string(contrast.as_str())),
                drawn.get(index).map_or("null", String::as_str),
                view::codes(column),
                value_labels(column) + &missing_codes(column),
            ));
            columns.push(column);
        }
        let from = offset.min(rows_kept.len());
        let to = rows_kept.len().min(from.saturating_add(limit));
        let rows: Vec<String> = rows_kept[from..to]
            .iter()
            .map(|&row| {
                let cells: Vec<String> = columns
                    .iter()
                    .map(|column| json_string(&zeff_core::display::labelled_cell(column, row)))
                    .collect();
                format!("[{}]", cells.join(", "))
            })
            .collect();
        format!(
            "{{\"type\": \"rows\", \"name\": {}, \"header\": {}, \"total\": {}, \"kept\": {}, \"offset\": {from}, \"variables\": [{}], \"rows\": [{}]}}",
            json_string(name),
            json_string(&zeff_core::display::frame_header(frame)),
            frame.table.rows(),
            rows_kept.len(),
            variables.join(", "),
            rows.join(", ")
        )
    }

    /// Keep the viewer's frame `name` to the rows of `condition` (#75): the rows of the frame
    /// the last run left, kept as `name.where(condition)` keeps them. As a line of JSON of
    /// type `filter`: whether it ran, how many rows it kept, what the engine said of the
    /// statement (a note of rows dropped where the condition was `NA`, or the error that
    /// stopped it), each diagnostic by its first line, and whether it was stopped. An empty
    /// condition keeps every row.
    ///
    /// From release 0.5, step 28 (Zemp Desktop's point 15), the rows are the run's own. Until
    /// then the host ran the last run's script again with the statement after it, and that
    /// second run was not always the run: a script that draws at random and sets no seed
    /// drew again, one that reads the clock read it again, and a file changed since was read
    /// as it had become, so the viewer showed other rows under the run's heading. Now the
    /// frame the run left is written as an Arrow file, which holds every type and all a
    /// frame carries (Language Reference, section 6.1), into a project of its own in
    /// memory, and the engine runs there the two statements that read it and keep its rows.
    /// Nothing of the reader's project is run, read or written.
    ///
    /// The condition sees the frame's variables, the other frames the run left, by their
    /// names, and the project's own functions, with the `use` lines of the script that ran.
    /// It does not see a number or a list the script bound: the engine gives a host the
    /// frames of a run and no other value. The filter is stopped between two of its steps
    /// where `cancelled` says so.
    pub fn filter(&self, name: &str, condition: &str, cancelled: fn() -> bool) -> String {
        let answer = |ok: bool, rows: usize, said: &str, stopped: bool| {
            format!(
                "{{\"type\": \"filter\", \"ok\": {ok}, \"rows\": {rows}, \"said\": {}, \"stopped\": {stopped}}}",
                json_string(said)
            )
        };
        self.kept.borrow_mut().take();
        let condition = condition.trim();
        if condition.is_empty() {
            self.filtered.borrow_mut().take();
            return answer(true, 0, "", false);
        }
        if condition.contains(['\n', '\r']) {
            return answer(false, 0, "a condition is one line", false);
        }
        let frames = self.frames.borrow();
        let Some((_, frame)) = frames.iter().rev().find(|(bound, _)| bound == name) else {
            return answer(false, 0, "run the script first", false);
        };
        let project = match self.opened() {
            Ok(project) => project,
            Err((said, _)) => return answer(false, 0, first_line(&said), false),
        };
        if let Some(said) = another_engine(&project) {
            return answer(false, 0, first_line(&said), false);
        }
        // The scratch project: the reader's project file, its own functions, and the clock
        // as it stands now.
        let scratch = zeff_engine::fs::MemoryFileSystem::new();
        let root = Path::new(ROOT);
        scratch.add_file(
            root.join(zeff_engine::project::MANIFEST),
            &project.manifest_text,
        );
        if let Some(now) = self.fs.now() {
            scratch.set_clock(now);
        }
        for file in zeff_engine::project::script_files(&self.fs, &project, &["functions"])
            .unwrap_or_default()
        {
            if let Ok(bytes) = self.fs.read(&root.join(&file)) {
                scratch.add_file(root.join(&file), bytes);
            }
        }
        let mut text = String::new();
        if let Some((_, ran)) = self.last.borrow().as_ref() {
            for item in zeff_engine::session::split_statements(ran).unwrap_or_default() {
                if item.split_whitespace().next() == Some("use") {
                    text.push_str(&item);
                    text.push('\n');
                }
            }
        }
        // The frame, and each other frame of the run the condition names that is no
        // variable of the frame: each written as the engine's own file, and read back.
        let named = |word: &str| {
            condition
                .split(|c: char| !(c.is_alphanumeric() || c == '_'))
                .any(|one| one == word)
        };
        let mut given: Vec<&str> = Vec::new();
        for (bound, other) in frames.iter().rev() {
            let wanted = bound == name || (named(bound) && frame.table.column(bound).is_none());
            if !wanted || given.contains(&bound.as_str()) {
                continue;
            }
            if cancelled() {
                return answer(false, 0, "", true);
            }
            let file = format!("data/{}.arrow", given.len() + 1);
            match zeff_columns::write_arrow_file(&other.table) {
                Ok(bytes) => scratch.add_file(root.join(&file), bytes),
                Err(error) => {
                    return answer(
                        false,
                        0,
                        &format!(
                            "the frame `{bound}` could not be set out to be filtered: {error}"
                        ),
                        false,
                    );
                }
            }
            text.push_str(&format!("let {bound} = import(\"{file}\")\n"));
            given.push(bound);
        }
        let line = u32::try_from(text.lines().count() + 1).unwrap_or(u32::MAX);
        text.push_str(&format!("let {FILTERED} = {name}.where({condition})\n"));
        let Ok(apart) = Project::open(&scratch, root) else {
            return answer(
                false,
                0,
                "the project's `zeff.toml` could not be read",
                false,
            );
        };
        let options = RunOptions {
            memory: match project.manifest.memory {
                Some(_) => None,
                None => Some(self.budget(None)),
            },
            ..RunOptions::default()
        };
        let control = Control::asking(cancelled);
        let (outcome, kept) = run_script_keeping(
            &scratch,
            &apart,
            FILTER_SCRIPT,
            &text,
            &options,
            &control,
            None,
        );
        drop(frames);
        let kept = kept.into_iter().find(|(bound, _)| bound == FILTERED);
        // What the engine said of the statement that keeps the rows; where it kept none and
        // said nothing of that statement, what it said of the run, which stopped before it
        // (a frame it had no room to read back, say).
        let said = outcome
            .output
            .statements
            .iter()
            .find(|one| one.line == line)
            .map(|one| one.stderr.as_str())
            .filter(|said| kept.is_some() || !said.is_empty())
            .unwrap_or(outcome.output.stderr.as_str());
        let headlines: Vec<&str> = said
            .lines()
            .filter(|line| {
                ["error", "warning", "note"]
                    .iter()
                    .any(|kind| line.starts_with(kind))
            })
            .collect();
        let said = headlines.join("\n");
        match kept {
            Some((_, frame)) => {
                let rows = frame.table.rows();
                *self.filtered.borrow_mut() =
                    Some((name.to_string(), condition.to_string(), frame));
                answer(true, rows, &said, false)
            }
            None if cancelled() => answer(false, 0, "", true),
            None => answer(false, 0, &said, false),
        }
    }

    /// A data file of the project read for the import preview (the Zemp Specification, section
    /// 8, "Importing data"; release 0.5, step 19): the engine runs the one statement
    /// `let … = call`, where `call` is the `import(…)` the interface will write, as it would
    /// run it in `script`, so that what the preview shows is what the statement reads. It is
    /// run apart from the runs of the page: the frames, the prints and the plots of the last
    /// run, its text, the viewer's filter and the note of what a run wrote are left as they
    /// are, and no file of the project is written (the engine keeps its note of the file's
    /// columns in its own folder, as a check of the statement does, which is no file of the
    /// project and is never given to the interface). As a line of JSON of type `preview`:
    /// whether the file was read; then how many rows it has, each variable's name, type,
    /// count of missing values and side, and the first `rows` rows, each cell as the engine
    /// prints it and `null` where it is missing; and all the engine said of the statement
    /// (the reader's notes and warnings, or the error that stopped it) as it wrote it.
    ///
    /// Where `look` is the path of the file, the answer has what there is to choose from in it
    /// too, and in the file `member` of a zip archive: the names of a workbook's `sheets`, in
    /// its order (release 0.5, step 20), and, each only where there is any, the `members` of an
    /// archive, the `arrays` of records of a JSON file, and the first `lines` of a text with
    /// the characters of its `longest` (step 22).
    pub fn preview(
        &self,
        script: &str,
        call: &str,
        rows: usize,
        look: &str,
        member: &str,
    ) -> String {
        let mut said = self.previewed(script, call, rows);
        let found = if look.is_empty() {
            Found::default()
        } else {
            self.looked(look, member, &said)
        };
        let listed = |some: &[String]| -> String {
            let some: Vec<String> = some.iter().map(|one| json_string(one)).collect();
            some.join(", ")
        };
        said.truncate(said.len() - 1);
        said += &format!(", \"sheets\": [{}]", listed(&found.sheets));
        for (name, some) in [
            ("members", &found.members),
            ("arrays", &found.arrays),
            ("lines", &found.lines),
        ] {
            if !some.is_empty() {
                said += &format!(", \"{name}\": [{}]", listed(some));
            }
        }
        if found.longest > 0 {
            said += &format!(", \"longest\": {}", found.longest);
        }
        said + "}"
    }

    /// What there is to choose from in a data file, by the engine's own readers: the files of
    /// a zip archive, and of the file itself, or of the one packed in it, the sheets of a
    /// workbook, the arrays of records of a JSON file read without one named, and the first
    /// lines of a text that may be of fixed width. `said` is the engine's answer for the file.
    fn looked(&self, path: &str, member: &str, said: &str) -> Found {
        use zeff_columns::{json_read, packed};
        let mut found = Found::default();
        let Some(mut bytes) = self.file(path) else {
            return found;
        };
        let refused = |code: &str| said.contains(&format!("error[{code}]"));
        // The engine unpacks to a fifth of the memory budget, and no more is unpacked here.
        let limit = self.budget(None) / 5;
        let mut name = path.to_string();
        if packed::is_gzip(&bytes) {
            let lower = path.to_ascii_lowercase();
            if let Some(ending) = [".gz", ".gzip"].iter().find(|one| lower.ends_with(**one)) {
                name.truncate(path.len() - ending.len());
            }
            let Ok(inside) = packed::gunzip(&bytes, limit) else {
                return found;
            };
            bytes = inside;
        } else if extension_of(path) == "zip" {
            let members = packed::members(&bytes).unwrap_or_default();
            found.members = members.iter().map(|one| one.name.clone()).collect();
            let chosen = match (member, members.as_slice()) {
                ("", [only]) => Some(only),
                _ => members.iter().find(|one| one.name == member),
            };
            let Some(chosen) = chosen else {
                return found;
            };
            name.clone_from(&chosen.name);
            let Ok(inside) = packed::unzip(&bytes, chosen.index, limit) else {
                return found;
            };
            bytes = inside;
        }
        // A workbook the engine would not open is not opened for its sheets either: one of
        // another kind or with a password (Z0612), one that unpacks to more than the memory
        // allows (Z0704), and any while the engine is without its readers (Z0723).
        if let Some(kind) = workbook_kind(&name, &bytes) {
            if !["Z0612", "Z0704", "Z0723"].into_iter().any(refused) {
                found.sheets = sheets(&bytes, kind);
            }
            return found;
        }
        match extension_of(&name).as_str() {
            "json" if refused("Z0612") => {
                let text = String::from_utf8_lossy(&bytes);
                let ask = json_read::Ask::default();
                if let Err(json_read::JsonError::NoRecords { arrays, .. }) =
                    json_read::parse(&text, &ask)
                {
                    found.arrays = arrays;
                }
            }
            "fwf" | "txt" | "dat" => {
                let text = String::from_utf8_lossy(&bytes);
                let lines = text
                    .trim_start_matches('\u{FEFF}')
                    .lines()
                    .filter(|line| !line.trim().is_empty());
                for line in lines {
                    if found.lines.len() < LINES_SHOWN {
                        found.lines.push(line.chars().take(LINE_SHOWN).collect());
                    }
                    found.longest = found.longest.max(line.chars().count());
                }
            }
            _ => {}
        }
        found
    }

    /// [`Host::preview`] without what there is to choose from.
    fn previewed(&self, script: &str, call: &str, rows: usize) -> String {
        let answer = |ok: bool, total: usize, variables: &str, cells: &str, said: &str| {
            format!(
                "{{\"type\": \"preview\", \"ok\": {ok}, \"total\": {total}, \"variables\": [{variables}], \"rows\": [{cells}], \"said\": {}}}",
                json_string(said)
            )
        };
        let none = |said: &str| answer(false, 0, "", "", said);
        let call = call.trim();
        if call.is_empty() || call.contains(['\n', '\r']) {
            return none("error: an import is one line\n");
        }
        let project = match self.opened() {
            Ok(project) => project,
            Err((said, _)) => return none(&said),
        };
        if let Some(said) = another_engine(&project) {
            return none(&said);
        }
        let text = format!("let {PREVIEWED} = {call}\n");
        let options = RunOptions {
            memory: match project.manifest.memory {
                Some(_) => None,
                None => Some(self.budget(None)),
            },
            ..RunOptions::default()
        };
        let control = Control::asking(never);
        let (outcome, frames) =
            run_script_keeping(&self.fs, &project, script, &text, &options, &control, None);
        let said = outcome.output.stderr.as_str();
        let Some((_, frame)) = frames.into_iter().find(|(bound, _)| bound == PREVIEWED) else {
            return none(said);
        };
        let table = &frame.table;
        let mut variables = Vec::new();
        let mut columns = Vec::new();
        for (variable, column) in table.columns() {
            let right = matches!(
                zeff_core::display::column_alignment(column),
                zeff_core::value::Align::Right
            );
            // What a file of data with labels carries for it (release 0.5, step 21): its label,
            // its value labels and the codes its missing values had, each only where it has one.
            let mut carried = String::new();
            let metadata = column.metadata();
            if let Some(label) = metadata.get(zeff_columns::MetadataKey::Label) {
                carried += &format!(", \"label\": {}", json_string(label));
            }
            carried += &value_labels(column);
            carried += &missing_codes(column);
            variables.push(format!(
                "{{\"name\": {}, \"type\": {}, \"missing\": {}, \"right\": {right}{carried}}}",
                json_string(variable),
                json_string(column.ty().name()),
                column.n_missing(),
            ));
            columns.push(column);
        }
        let cells: Vec<String> = (0..table.rows().min(rows))
            .map(|row| {
                let cells: Vec<String> = columns
                    .iter()
                    .map(|column| match column.get(row) {
                        None | Some(zeff_columns::Value::Na) => "null".to_string(),
                        Some(_) => json_string(&zeff_core::display::labelled_cell(column, row)),
                    })
                    .collect();
                format!("[{}]", cells.join(", "))
            })
            .collect();
        answer(
            true,
            table.rows(),
            &variables.join(", "),
            &cells.join(", "),
            said,
        )
    }

    /// The runs recorded in the project, the latest first, as `zeff runs list` gives them
    /// (release 0.5, step 25; open decision #247, K7): a line of JSON of type `runs`, with
    /// `text`, what `zeff runs list` prints; `list`, what `zeff runs list --format json`
    /// gives; and `more`, for each run in the same order, what a list in an interface says
    /// besides: when it began, in the words `zeff runs show` has for a day (the year left
    /// out of a day of this year), or null for a run with no clock; how many warnings and
    /// errors the run gave; and whether what it printed is still kept (the engine keeps one
    /// output a script, the last). Nothing is run.
    pub fn runs(&self) -> String {
        let root = Path::new(ROOT);
        let runs = zeff_engine::runs_read::all(&self.fs, root);
        let this_year = self.this_year();
        let more: Vec<String> = runs
            .iter()
            .rev()
            .map(|run| {
                let count = |severity: &str| match &run.kept {
                    zeff_engine::runs_read::Kept::Record(record) => record
                        .messages
                        .iter()
                        .filter(|message| message.severity == severity)
                        .count(),
                    zeff_engine::runs_read::Kept::Early(_) => 0,
                };
                let began = Self::began_of(run, this_year.as_deref())
                    .map_or("null".to_string(), |words| json_string(&words));
                format!(
                    "{{\"run\": {}, \"began\": {began}, \"warnings\": {}, \"errors\": {}, \"output\": {}}}",
                    json_string(&run.name),
                    count("warning"),
                    count("error"),
                    self.output_of(&run.name).is_some()
                )
            })
            .collect();
        format!(
            "{{\"type\": \"runs\", \"text\": {}, \"list\": {}, \"more\": [{}]}}",
            json_string(&zeff_engine::runs_read::list_text(&runs, None)),
            zeff_engine::runs_read::list_json(&runs, None),
            more.join(", ")
        )
    }

    /// What the statements of a recorded run printed and said, as the engine keeps it beside
    /// the record (`output.json`), where it is still kept.
    fn output_of(&self, run: &str) -> Option<String> {
        let file = Path::new(ROOT)
            .join(zeff_engine::runs::FOLDER)
            .join(run)
            .join(zeff_engine::run_output::FILE);
        let text = self.fs.read_to_string(&file).ok()?;
        // Only what reads as JSON is passed on as JSON.
        zeff_engine::result_schema::json::Json::parse(&text)?;
        Some(text)
    }

    /// The last output of a script, for its page when a project is opened (open decision
    /// #179; release 0.5, step 26): a line of JSON of type `lastOutput`. `last` is what the
    /// engine gives (`run_output::last`: the last recorded run of the script, each statement
    /// as that run told it, with the run it is from), or null where no run of the script is
    /// recorded with its output. `began` says, for each run named there, when it began, in
    /// the words `zeff runs show` has for a day. `script_text` is the script as it ran: the
    /// file as the engine has it, or else `kept`, the text the interface kept of the run,
    /// whichever has the hash the output names; null where neither has, and the statements
    /// then cannot be laid against the script as it stands. No script is run.
    pub fn last_output(&self, script: &str, kept: Option<&str>) -> String {
        let root = Path::new(ROOT);
        let Some(last) = zeff_engine::run_output::last(&self.fs, root, script) else {
            return "{\"type\": \"lastOutput\", \"last\": null, \"began\": {}, \"script_text\": null}"
                .to_string();
        };
        let hash = last
            .get("script_hash")
            .and_then(|hash| hash.as_str())
            .map(str::to_string);
        let ran = |text: &str| {
            hash.as_deref() == Some(zeff_engine::run_record::hash_of(text.as_bytes()).as_str())
        };
        let text = self
            .fs
            .read_to_string(&root.join(script))
            .ok()
            .filter(|text| ran(text))
            .or_else(|| kept.filter(|text| ran(text)).map(str::to_string));
        // Each run the statements are from, once, with when it began.
        let mut named: Vec<&str> = Vec::new();
        let of_statements = last
            .get("statements")
            .and_then(|statements| statements.as_array())
            .unwrap_or_default();
        for run in last
            .get("run")
            .into_iter()
            .chain(of_statements.iter().filter_map(|one| one.get("run")))
            .filter_map(|run| run.as_str())
        {
            if !named.contains(&run) {
                named.push(run);
            }
        }
        let runs = zeff_engine::runs_read::all(&self.fs, root);
        let this_year = self.this_year();
        let began: Vec<String> = named
            .iter()
            .filter_map(|name| {
                let run = runs.iter().find(|run| run.name == *name)?;
                let words = Self::began_of(run, this_year.as_deref())?;
                Some(format!("{}: {}", json_string(name), json_string(&words)))
            })
            .collect();
        format!(
            "{{\"type\": \"lastOutput\", \"last\": {}, \"began\": {{{}}}, \"script_text\": {}}}",
            last.line(),
            began.join(", "),
            text.map_or("null".to_string(), |text| json_string(&text))
        )
    }

    /// When a recorded run began, in the words `zeff runs show` has for a day (the year left
    /// out of a day of `this_year`); none for a run with no clock.
    fn began_of(run: &zeff_engine::runs_read::Run, this_year: Option<&str>) -> Option<String> {
        let (on, at) = match &run.kept {
            zeff_engine::runs_read::Kept::Record(record) => {
                (record.on.as_deref(), record.at.as_deref())
            }
            zeff_engine::runs_read::Kept::Early(early) => {
                (early.on.as_deref(), early.at.as_deref())
            }
        };
        Some(format!(
            "{} at {}",
            zeff_engine::audit::day_said(on?, this_year),
            at?
        ))
    }

    /// The text of a recorded run's script, where the file stands as it stood at the run.
    fn as_it_ran(&self, run: &zeff_engine::runs_read::Run) -> Option<String> {
        let zeff_engine::runs_read::Kept::Record(record) = &run.kept else {
            return None;
        };
        let text = self
            .fs
            .read_to_string(&Path::new(ROOT).join(&record.script))
            .ok()?;
        (zeff_engine::run_record::hash_of(text.as_bytes()) == record.script_hash).then_some(text)
    }

    /// The year by the project's clock, which `zeff runs show` leaves out of a day of this
    /// year; none where there is no clock.
    fn this_year(&self) -> Option<String> {
        let (day, _) = zeff_engine::runs::day_and_time(self.fs.now()?);
        day.get(..4).map(str::to_string)
    }

    /// One recorded run, as `zeff runs show` gives it: a line of JSON of type `runShown`,
    /// with `text`, what `zeff runs show <run>` prints; `record`, the record itself, as
    /// `--format json` gives it; `output`, what its statements printed and said, or null
    /// where the engine has let that go; and `script_text`, the script's text where the
    /// file stands as it stood at the run (its hash is the record's), or null where it has
    /// changed since or is gone. A run is named as `zeff runs show` names it.
    /// Where there is no such run, `ok` is false and `message` is the engine's reason.
    pub fn run_shown(&self, run: &str) -> String {
        let runs = zeff_engine::runs_read::all(&self.fs, Path::new(ROOT));
        match zeff_engine::runs_read::find(&runs, run) {
            Ok(found) => format!(
                "{{\"type\": \"runShown\", \"ok\": true, \"run\": {}, \"text\": {}, \"record\": {}, \"output\": {}, \"script_text\": {}}}",
                json_string(&found.name),
                json_string(&zeff_engine::runs_read::show_text(
                    found,
                    self.this_year().as_deref()
                )),
                zeff_engine::runs_read::show_json(found),
                self.output_of(&found.name)
                    .unwrap_or_else(|| "null".to_string()),
                self.as_it_ran(found)
                    .map_or("null".to_string(), |text| json_string(&text))
            ),
            Err(message) => format!(
                "{{\"type\": \"runShown\", \"ok\": false, \"message\": {}}}",
                json_string(&message)
            ),
        }
    }

    /// Two recorded runs compared, as `zeff runs diff <first> <second>` compares them: a
    /// line of JSON of type `runsCompared`, with `text`, what it prints, and `diff`, what
    /// `--format json` gives. Where a run is not found or cannot be compared, `ok` is false
    /// and `message` is the engine's reason.
    pub fn runs_compared(&self, first: &str, second: &str) -> String {
        let runs = zeff_engine::runs_read::all(&self.fs, Path::new(ROOT));
        match zeff_engine::runs_diff::pair(&runs, &[first, second]) {
            Ok((first, second)) => format!(
                "{{\"type\": \"runsCompared\", \"ok\": true, \"text\": {}, \"diff\": {}}}",
                json_string(&zeff_engine::runs_diff::diff_text(first, second)),
                zeff_engine::runs_diff::diff_json(first, second)
            ),
            Err(message) => format!(
                "{{\"type\": \"runsCompared\", \"ok\": false, \"message\": {}}}",
                json_string(&message)
            ),
        }
    }

    /// Verify the replication package this project was opened from, as `zeff verify` verifies
    /// a folder a package was unpacked into (release 0.5, step 31; open decision #117; the
    /// engine's `verify`): every script that has a record of its author's is run again from
    /// nothing, in the order the records give, and each new run is compared with that record.
    /// `shown` is the package as the reader named it, the zip's name; `authors` are the runs
    /// whose records came in the package.
    ///
    /// The engine takes the latest record of each script as its author's. A reader's own runs
    /// in the project have records too, so the package is laid out afresh for the engine, in a
    /// store of its own: the project's files as they stand, and of the engine's folder the
    /// data manifest, the files of the data roots, and the records of `authors` alone. The
    /// engine unpacks that into a working folder beside it and runs there, so nothing of the
    /// project is written, and no frame, print or plot of the last run is touched.
    ///
    /// As a line of JSON of type `verified`: `ok` true with the verdict's words, its exit
    /// code, `text`, what `zeff verify` prints, and `report`, what `--format json` gives; or
    /// `ok` false with `message`, the engine's reasons, one to a line, where the package
    /// cannot be verified at all, and `pinned` and `engine` where the reason is that the
    /// package pins another engine than this one, which is then not run.
    pub fn verify(&self, shown: &str, authors: &[&str]) -> String {
        let refused = |message: &str, pin: Option<(&str, &str)>| {
            format!(
                "{{\"type\": \"verified\", \"ok\": false, \"message\": {}{}}}",
                json_string(message),
                match pin {
                    Some((pinned, engine)) => format!(
                        ", \"pinned\": {}, \"engine\": {}",
                        json_string(pinned),
                        json_string(engine)
                    ),
                    None => String::new(),
                }
            )
        };
        // The engine a package pins is asked first, of the project file as it stands, so that
        // the answer can name both engines; the engine's own sentence names its command line.
        if let Ok(project) = self.opened()
            && project.manifest.zeff != engine_version()
        {
            return refused(
                &format!(
                    "`{shown}` is pinned to Zeff {}, and this is Zeff {}.",
                    project.manifest.zeff,
                    engine_version()
                ),
                Some((&project.manifest.zeff, engine_version())),
            );
        }
        let laid = zeff_engine::fs::MemoryFileSystem::new();
        if let Some(now) = self.fs.now() {
            laid.set_clock(now);
        }
        let package = Path::new("/package");
        let work = Path::new("/work");
        laid.add_dir(package);
        laid.add_dir(work);
        fn walk(fs: &dyn FileSystem, folder: &Path, name: &str, found: &mut Vec<String>) {
            let mut entries = fs.list(folder).unwrap_or_default();
            entries.sort();
            for entry in entries {
                let path = folder.join(&entry);
                let named = match name {
                    "" => entry.clone(),
                    _ => format!("{name}/{entry}"),
                };
                if fs.is_dir(&path) {
                    walk(fs, &path, &named, found);
                } else {
                    found.push(named);
                }
            }
        }
        let mut found = Vec::new();
        walk(&self.fs, Path::new(ROOT), "", &mut found);
        let record = format!("/{}", zeff_engine::run_record::FILE);
        for name in found {
            let taken = match name.strip_prefix(".zeff/") {
                // The interface's own folder is no part of a package.
                None => !name.starts_with(".zemp/"),
                Some(rest) => {
                    name == zeff_engine::data_manifest::FILE
                        || rest.starts_with("roots/")
                        || rest
                            .strip_prefix("runs/")
                            .and_then(|run| run.strip_suffix(&record))
                            .is_some_and(|run| authors.contains(&run))
                }
            };
            if !taken {
                continue;
            }
            let mut from = PathBuf::from(ROOT);
            let mut to = package.to_path_buf();
            for part in name.split('/') {
                from.push(part);
                to.push(part);
            }
            match self.fs.map(&from) {
                Ok(bytes) => laid.add_file(&to, &bytes[..]),
                Err(error) => return refused(&format!("cannot read `{name}`: {error}"), None),
            }
        }
        let asked = zeff_engine::verify::Asked {
            source: package,
            shown,
            work,
            data: &[],
            any_engine: false,
            build: zeff_web::build(),
        };
        match zeff_engine::verify::verify(&laid, &asked) {
            Ok(report) => format!(
                "{{\"type\": \"verified\", \"ok\": true, \"verdict\": {}, \"exit_code\": {}, \"text\": {}, \"report\": {}}}",
                json_string(report.verdict.words()),
                report.verdict.exit_code(),
                json_string(&zeff_engine::verify::text(&report, shown)),
                zeff_engine::verify::json(&report, shown)
            ),
            Err(reasons) => refused(&reasons.join("\n"), None),
        }
    }

    /// The bug report of a script's failure, as `zeff report-bug` builds it (Language Reference,
    /// section 11.1; the Zemp Specification, section 5, "Report a problem"): the engine runs
    /// the script, keeps the failing statement and only the statements it needs, runs them
    /// alone to see that they fail in the same way, and writes what went wrong, the engine's
    /// version and `platform`, those statements, and the schema of the data, never a row. The
    /// report is built here and written nowhere: the interface shows it whole and the user
    /// saves it, and nothing is sent. As a line of JSON of type `report`: the report's file
    /// name, its text, its kind and code, how many statements it keeps of how many; or, where
    /// there is nothing to report, why, in the engine's words (its first line).
    pub fn report(&self, script: &str, text: &str, platform: &str) -> String {
        self.report_with(script, text, platform, None)
    }

    /// [`Host::report`] with the engine's test hook, which plants an internal error at the
    /// statement on `line`; for tests alone, as the engine's own tests use it.
    pub fn report_planted(&self, script: &str, text: &str, platform: &str, line: u32) -> String {
        self.report_with(script, text, platform, Some(line))
    }

    fn report_with(
        &self,
        script: &str,
        text: &str,
        platform: &str,
        planted: Option<u32>,
    ) -> String {
        use zeff_engine::bug_report::{self, Asked};
        let none = |message: &str| {
            format!(
                "{{\"type\": \"report\", \"ok\": false, \"message\": {}}}",
                json_string(message)
            )
        };
        let project = match self.opened() {
            Ok(project) => project,
            Err((said, _)) => return none(first_line(&said)),
        };
        if let Some(said) = another_engine(&project) {
            return none(first_line(&said));
        }
        let options = RunOptions {
            memory: match project.manifest.memory {
                Some(_) => None,
                None => Some(self.budget(None)),
            },
            panic_at_line: planted,
            ..RunOptions::default()
        };
        let asked = Asked {
            script,
            text,
            line: None,
            reference: None,
            include_data: false,
            synthetic: false,
            trials: bug_report::TRIALS,
            platform,
            options,
        };
        match bug_report::build(&self.fs, &project, &asked) {
            Ok(report) => format!(
                "{{\"type\": \"report\", \"ok\": true, \"kind\": {}, \"code\": {}, \"name\": {}, \"text\": {}, \"kept\": {}, \"of\": {}, \"reduced\": {}}}",
                json_string(report.kind.name()),
                report
                    .code
                    .as_deref()
                    .map_or("null".to_string(), json_string),
                json_string(&report.name),
                json_string(&report.text),
                report.kept,
                report.of,
                report.reduced
            ),
            Err(why) => none(why.to_string().lines().next().unwrap_or_default()),
        }
    }

    /// The bindings of a text with their types, as `zeff repl`'s `:vars` lists those of its
    /// session: each name once, with the type the engine's checker gives it now (a later `let`
    /// shadows an earlier one), the names lined up, in the order they were last bound; only
    /// the bindings of the text's top level, which a statement after it can read. As a line of
    /// JSON of type `vars`: what is printed, and what is said where there is no binding.
    pub fn vars(&self, script: &str, text: &str) -> String {
        let answer = |printed: &str, said: &str| {
            format!(
                "{{\"type\": \"vars\", \"printed\": {}, \"said\": {}}}",
                json_string(printed),
                json_string(said)
            )
        };
        let none = "no bindings yet: `let name = ...` makes one\n";
        let project = match self.opened() {
            Ok(project) => project,
            Err((said, _)) => return answer("", &said),
        };
        if let Some(said) = another_engine(&project) {
            return answer("", &said);
        }
        let Ok(registry) = zeff_engine::registry::registry() else {
            return answer("", none);
        };
        let program = check_in_project(&self.fs, &project, script, text, registry)
            .checked
            .program;
        let mut bindings: Vec<&zeff_ir::Binding> = Vec::new();
        for statement in &program.statements {
            if let Statement::Let { binding, .. } = statement
                && let Some(binding) = program.bindings.get(*binding)
            {
                bindings.retain(|b| b.name != binding.name);
                bindings.push(binding);
            }
        }
        if bindings.is_empty() {
            return answer("", none);
        }
        let width = bindings
            .iter()
            .map(|b| b.name.chars().count())
            .max()
            .unwrap_or(0);
        let printed: String = bindings
            .iter()
            .map(|binding| format!("{:width$}  {}\n", binding.name, binding.ty))
            .collect();
        answer(&printed, "")
    }

    /// The help page of a name inside this project, as `zeff help <name> --format json` gives it
    /// (open decision #388; Zeff 0.11.0): a function of the project's modules first, then what
    /// the engine has of the name, a function, a dataset, a package, a code, a method or a page
    /// of the language. A line of JSON of type `help`: `record` is the engine's own record (its
    /// `kind`, its `page` in parts, its `notes` and its `text`, the page as printed), or null
    /// with the engine's sentence in `message` where nothing has the name.
    pub fn help(&self, name: &str) -> String {
        let Ok(registry) = zeff_engine::registry::registry() else {
            return help_answer(Err(String::new()));
        };
        let own = Project::open(&self.fs, Path::new(ROOT))
            .ok()
            .and_then(|project| zeff_engine::help::find_own(&self.fs, &project, registry, name));
        help_answer(match own {
            Some(found) => Ok(found.json(registry, name)),
            None => zeff_engine::help::find(registry, name).map(|found| found.json(registry, name)),
        })
    }

    /// The help page of a name as a script of this project has it (release 0.5, step 11): a
    /// function the script defines itself, or one of the project's modules as the script sees
    /// it, as the language server's hover says it; then as [`Host::help`]. `text` is the
    /// script as it stands in the editor.
    pub fn help_in(&self, script: &str, text: &str, name: &str) -> String {
        let (Ok(registry), Ok(project)) = (
            zeff_engine::registry::registry(),
            Project::open(&self.fs, Path::new(ROOT)),
        ) else {
            return self.help(name);
        };
        let program = check_in_project(&self.fs, &project, script, text, registry)
            .checked
            .program;
        let (module, function) = match name.split_once("::") {
            Some((module, function)) => (Some(module), function),
            None => (None, name),
        };
        let pages: Vec<zeff_engine::help::OwnPage> = program
            .functions
            .iter()
            .filter(|f| f.name == function)
            .filter(|f| module.is_none_or(|m| f.module.as_deref() == Some(m)))
            .map(zeff_engine::help::OwnPage::of)
            .collect();
        if pages.is_empty() {
            return self.help(name);
        }
        help_answer(Ok(
            zeff_engine::help::Found::Project(pages).json(registry, name)
        ))
    }

    /// One message of the Language Server Protocol (its body, a JSON object) given to the
    /// engine's own language server, as `zeff lsp` serves an editor; what it answers, the bodies
    /// of the messages to send back in order, as a JSON array of texts. A document is named by
    /// a `file:///project/…` address, where this host keeps the project.
    pub fn language(&self, body: &str) -> String {
        let answer = self.language.borrow_mut().handle(&self.fs, body.as_bytes());
        let messages: Vec<String> = answer.messages.iter().map(|one| json_string(one)).collect();
        format!("[{}]", messages.join(", "))
    }

    /// The engine's check of the text of `script`, as `zeff check` makes it, as a line of
    /// JSON of type `checked`: its exit code; all it says, as `zeff check` writes it (`said`),
    /// and that in two parts, what it found (`found`) and its last line (`summary`); and each
    /// finding as the engine's JSON record (`findings`).
    pub fn check(&self, script: &str, text: &str) -> String {
        let project = match self.opened() {
            Ok(project) => project,
            Err((said, exit_code)) => {
                return format!(
                    "{{\"type\": \"checked\", \"exit_code\": {exit_code}, \"said\": {0}, \"found\": {0}, \"summary\": \"\", \"findings\": [], \"ranges\": []}}",
                    json_string(&said)
                );
            }
        };
        if let Some(said) = another_engine(&project) {
            return format!(
                "{{\"type\": \"checked\", \"exit_code\": 4, \"said\": {0}, \"found\": {0}, \"summary\": \"\", \"findings\": [], \"ranges\": []}}",
                json_string(&said)
            );
        }
        let registry = match zeff_engine::registry::registry() {
            Ok(registry) => registry,
            Err(_) => {
                return "{\"type\": \"checked\", \"exit_code\": 2, \"said\": \"\", \"found\": \"\", \"summary\": \"\", \"findings\": [], \"ranges\": []}".to_string();
            }
        };
        let in_project = check_in_project(&self.fs, &project, script, text, registry);
        let mut sources = Sources::new();
        sources.add(Source::new(script.to_string(), text.to_string()));
        for module in in_project.module_sources {
            sources.add(module);
        }
        let diagnostics: Vec<Diagnostic> = in_project.checked.diagnostics.into_vec();
        let count = |severity: Severity| {
            diagnostics
                .iter()
                .filter(|one| one.severity == severity)
                .count()
        };
        let (errors, warnings) = (count(Severity::Error), count(Severity::Warning));
        let found: Vec<String> = diagnostics.iter().map(|one| one.render(&sources)).collect();
        let plural = |n: usize, word: &str| {
            if n == 1 {
                format!("{n} {word}")
            } else {
                format!("{n} {word}s")
            }
        };
        let summary = if errors == 0 && warnings == 0 {
            format!("checked {script}: no problems")
        } else {
            format!(
                "{script}: {}, {}",
                plural(errors, "error"),
                plural(warnings, "warning")
            )
        };
        let records: Vec<String> = diagnostics
            .iter()
            .map(|one| one.to_json(&sources))
            .collect();
        let found = found.join("\n");
        // `zeff check` sets its last line apart by a blank line where it found an error or a
        // warning, and writes it straight after a note.
        let said = if found.is_empty() {
            format!("{summary}\n")
        } else if errors + warnings > 0 {
            format!("{found}\n{summary}\n")
        } else {
            format!("{found}{summary}\n")
        };
        format!(
            "{{\"type\": \"checked\", \"exit_code\": {}, \"said\": {}, \"found\": {}, \"summary\": {}, \"findings\": [{}], \"ranges\": {}}}",
            i32::from(errors > 0),
            json_string(&said),
            json_string(&found),
            json_string(&summary),
            records.join(", "),
            ranges_json(script, text)
        )
    }

    /// What each statement of the text needs, from the engine's dependency graph
    /// (`zeff_engine::dependencies`), as a line of JSON of type `dependencies`: for each
    /// top-level statement, the line it begins on, the name it makes, the lines of the
    /// statements it reads from, whether it sets the seed, whether it draws from the run's
    /// stream of random numbers and whether it writes a file (each itself or through a
    /// function of the project), the lines of every statement it rests on, itself included,
    /// and the lines a run of it alone runs. These are more where it or one it rests on
    /// draws: every statement before it that draws runs too, so that it draws the numbers it
    /// draws in a run of the whole script (release 0.5, step 33; until then a statement run
    /// alone left them out, and drew others). The graph does not see a statement that reads
    /// a file another one writes.
    pub fn dependencies(&self, script: &str, text: &str) -> String {
        let empty = "{\"type\": \"dependencies\", \"statements\": []}".to_string();
        let Ok(project) = Project::open(&self.fs, Path::new(ROOT)) else {
            return empty;
        };
        let Ok(registry) = zeff_engine::registry::registry() else {
            return empty;
        };
        let program = check_in_project(&self.fs, &project, script, text, registry)
            .checked
            .program;
        let graph = graph(&program, script);
        let line = |index: usize| position(text, graph.statements[index].span.start).line + 1;
        let lines = |indices: &[usize]| {
            indices
                .iter()
                .map(|index| line(*index).to_string())
                .collect::<Vec<_>>()
                .join(", ")
        };
        let listed: Vec<String> = graph
            .statements
            .iter()
            .enumerate()
            .map(|(index, node)| {
                let makes = node
                    .defines
                    .and_then(|binding| program.bindings.get(binding))
                    .map_or("null".to_string(), |binding| json_string(&binding.name));
                format!(
                    "{{\"line\": {}, \"makes\": {makes}, \"reads\": [{}], \"seeds\": {}, \"draws\": {}, \"writes\": {}, \"needs\": [{}], \"runs\": [{}]}}",
                    line(index),
                    lines(&node.reads),
                    node.seeds,
                    node.draws,
                    node.writes_file,
                    lines(&graph.needed_by(index).statements),
                    lines(&graph.needed_for(&[index]))
                )
            })
            .collect();
        format!(
            "{{\"type\": \"dependencies\", \"statements\": [{}]}}",
            listed.join(", ")
        )
    }

    /// For each statement of the text, in order, as a JSON array: where it begins and ends;
    /// the name it binds; whether it ran, and what it printed and said; the type of what it
    /// made and its dimensions (the rows and columns of a frame or a table, the length of a
    /// column or a list, the observations of a fit or a test); for a frame bound by `let`,
    /// its rows and variables, and the memory the engine counts for it (Engine Specification,
    /// section 8.3, point 7); and, where it stopped the run, the engine's record of the error.
    /// Every word and number is the engine's own fact of the statement (open decision #175,
    /// C5 and C22, from Zeff 0.9.0: `zeff_engine::statements`), as the engine's own host for
    /// the browser reads them: the script is checked in the project and the run's record is
    /// set beside it. Until release 0.3 the worker read the name and the type from the checked
    /// program itself and matched the frames to their statements by their order.
    ///
    /// With them, the names the statements of the script bind: `None` where the engine's
    /// facts could not be had.
    fn each(
        &self,
        project: &Project,
        script: &str,
        text: &str,
        output: &Output,
    ) -> (String, Option<Vec<String>>) {
        let facts = match zeff_engine::registry::registry() {
            Ok(registry) => statement_facts(
                &check_in_project(&self.fs, project, script, text, registry)
                    .checked
                    .program,
                script,
                text,
                registry,
                output,
            ),
            Err(_) => Vec::new(),
        };
        let mut listed = Vec::new();
        for statement in statements(script, text) {
            let fact = facts.iter().find(|one| one.line == statement.line);
            let name = fact.and_then(|one| one.name.clone());
            let result = fact.and_then(|one| one.result.as_ref());
            let frame = match result {
                Some(made) if made.ty == "Frame" && name.is_some() => format!(
                    "{{\"rows\": {}, \"variables\": {}}}",
                    made.rows.unwrap_or(0),
                    made.columns.unwrap_or(0)
                ),
                _ => "null".to_string(),
            };
            let held = output.memory.iter().find_map(|note| match note {
                MemoryNote::Bound {
                    name: bound,
                    line,
                    own,
                    kept,
                    ..
                } if *line == statement.line && Some(bound) == name.as_ref() => {
                    Some(format!("{{\"own\": {own}, \"kept\": {kept}}}"))
                }
                _ => None,
            });
            let text_of = |value: Option<&str>| match value {
                Some(value) => json_string(value),
                None => "null".to_string(),
            };
            let count = |value: Option<u64>| match value {
                Some(value) => value.to_string(),
                None => "null".to_string(),
            };
            listed.push(format!(
                "{{\"line\": {}, \"end\": {}, \"kind\": \"{}\", \"name\": {}, \"type\": {}, \"ran\": {}, \"cached\": {}, \"stdout\": {}, \"stderr\": {}, \"frame\": {frame}, \"memory\": {}, \"rows\": {}, \"columns\": {}, \"length\": {}, \"n\": {}, \"error\": {}}}",
                statement.line,
                statement.end,
                statement.kind,
                text_of(name.as_deref()),
                text_of(result.map(|made| made.ty.as_str())),
                fact.is_some_and(|one| one.ran),
                fact.is_some_and(|one| one.cached),
                json_string(fact.map_or("", |one| one.stdout.as_str())),
                json_string(fact.map_or("", |one| one.stderr.as_str())),
                held.unwrap_or_else(|| "null".to_string()),
                count(result.and_then(|made| made.rows)),
                count(result.and_then(|made| made.columns)),
                count(result.and_then(|made| made.length)),
                count(result.and_then(|made| made.n)),
                // The engine's record of the error is a line of JSON already.
                fact.and_then(|one| one.error.clone())
                    .unwrap_or_else(|| "null".to_string()),
            ));
        }
        let bound = (!facts.is_empty()).then(|| {
            facts
                .iter()
                .filter_map(|one| one.name.clone())
                .collect::<Vec<String>>()
        });
        (format!("[{}]", listed.join(", ")), bound)
    }

    /// The outcome of a run as a line of JSON, with each statement (see [`Host::each`]) and
    /// the frames its bindings hold: each by name with its rows and variables, which is what
    /// an interface lists before it asks for one.
    fn done(
        &self,
        script: &str,
        aside: bool,
        exit_code: i32,
        stdout: &str,
        stderr: &str,
        statements: &str,
    ) -> String {
        // A run made aside kept no frame: it lists none.
        let held = self.frames.borrow();
        let frames: Vec<String> = held
            .iter()
            .filter(|_| !aside)
            .map(|(name, frame)| {
                format!(
                    "{{\"name\": {}, \"rows\": {}, \"variables\": {}}}",
                    json_string(name),
                    frame.table.rows(),
                    frame.table.names().len()
                )
            })
            .collect();
        // The plots the statements made, as the engine's own host for the browser lists them:
        // each with the line of its statement, the name that binds it where one does, its
        // kind (the marks of its layers, or `diagram` for a plot that draws one and so has no
        // mark) and its theme. From Zeff 0.10.0 (open decision #349, point 4) the theme is
        // the plot's own, `journal` where its script gives none; `themed` says whether the
        // script gives one; and the form is told where it is the dark one.
        let kept = self.plots.borrow();
        let plots: Vec<String> = kept
            .iter()
            .filter(|one| one.script == script)
            .flat_map(|one| one.plots.iter())
            .map(|made| {
                let mut marks: Vec<&str> = Vec::new();
                for layer in &made.plot.layers {
                    let mark = layer.mark.name();
                    if !marks.contains(&mark) {
                        marks.push(mark);
                    }
                }
                if made.plot.diagram.is_some() {
                    marks.push("diagram");
                }
                format!(
                    "{{\"line\": {}, \"name\": {}, \"kind\": {}, \"theme\": {},{} \"themed\": {}}}",
                    made.line,
                    made.name.as_deref().map_or("null".to_string(), json_string),
                    json_string(&marks.join(", ")),
                    json_string(made.plot.theme.name.name()),
                    if made.plot.theme.mode == zeff_core::value::ThemeMode::Dark {
                        " \"mode\": \"dark\","
                    } else {
                        ""
                    },
                    made.plot.themed
                )
            })
            .collect();
        // The files the run wrote, by their paths from the project's folder; the engine's own
        // folder, `.zeff/`, is rebuilt on every run and is not the project's to keep.
        let written: Vec<String> = self
            .fs
            .written()
            .iter()
            .filter_map(|path| path.strip_prefix(ROOT).ok())
            .map(|path| path.to_string_lossy().replace('\\', "/"))
            .filter(|path| !path.is_empty() && path != ".zeff" && !path.starts_with(".zeff/"))
            .map(|path| json_string(&path))
            .collect();
        // The files of the run's record, and what earlier runs printed that it let go
        // (release 0.5, step 24): the engine's own, kept by the interface apart from the
        // files the script wrote.
        let of_runs = |paths: Vec<std::path::PathBuf>| -> String {
            let within = format!("{}/", zeff_engine::runs::FOLDER);
            let found: Vec<String> = paths
                .iter()
                .filter_map(|path| path.strip_prefix(ROOT).ok())
                .map(|path| path.to_string_lossy().replace('\\', "/"))
                .filter(|path| path.starts_with(&within))
                .map(|path| json_string(&path))
                .collect();
            found.join(", ")
        };
        format!(
            "{{\"type\": \"done\", \"exit_code\": {exit_code}, \"stdout\": {}, \"stderr\": {}, \"statements\": {statements}, \"frames\": [{}], \"plots\": [{}], \"written\": [{}], \"recorded\": [{}], \"let_go\": [{}]}}",
            json_string(stdout),
            json_string(stderr),
            frames.join(", "),
            plots.join(", "),
            written.join(", "),
            of_runs(self.fs.written()),
            of_runs(self.fs.removed())
        )
    }
}

/// The answer to a request for a help page: the engine's record, or its sentence.
fn help_answer(found: Result<String, String>) -> String {
    match found {
        Ok(record) => format!("{{\"type\": \"help\", \"record\": {record}, \"message\": \"\"}}"),
        Err(message) => format!(
            "{{\"type\": \"help\", \"record\": null, \"message\": {}}}",
            json_string(&message)
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every file under a folder of the store, by its path, in order.
    fn files_under(fs: &Recording, folder: &Path, found: &mut Vec<String>) {
        let mut names = fs.list(folder).unwrap_or_default();
        names.sort();
        for name in names {
            let path = folder.join(&name);
            if fs.is_dir(&path) {
                // The engine's own folder is its own: its note of a file's columns
                // (`.zeff/schemas/`), which a check of the statement makes too, is no file of
                // the project and is never given to the interface.
                if name != ".zeff" {
                    files_under(fs, &path, found);
                }
            } else {
                found.push(path.display().to_string());
            }
        }
    }

    #[test]
    fn a_run_is_given_the_cache_with_an_eighth_of_the_budget_unless_the_project_sets_its_room() {
        // Release 0.5, step 27 (#424).
        let host = Host::new("demo");
        let project = Project::open(&host.fs, Path::new(ROOT)).unwrap();
        let options = host.run_options(&project, Some(8_000_000_000), 0, false);
        // A device of 8 GB: the browser's budget is the smaller of 3.5 GB and half of it.
        assert_eq!(options.memory, Some(default_budget(Some(8_000_000_000))));
        assert_eq!(options.cache, Some(default_budget(Some(8_000_000_000)) / 8));
        assert_eq!(options.width, RunOptions::default().width);
        assert!(options.hash_results && options.result_keys && !options.fresh);
        assert_eq!(
            options.results,
            Some(zeff_engine::run::ResultUse {
                fresh: false,
                from_us: 10_000
            })
        );
        assert_eq!(
            options.build.as_deref(),
            Some("source web d0f1e9af3d96ef0fcd3009ebd9fe6c5652df7903")
        );
        // A budget the host was given stands for the device's.
        host.give_budget(Some(800));
        assert_eq!(host.run_options(&project, None, 96, false).cache, Some(100));
        assert_eq!(host.run_options(&project, None, 96, false).width, 96);
        // The project's own `memory` and `cache` come first.
        host.add_file(
            "zeff.toml",
            b"[project]\nname = \"demo\"\nzeff = \"0.11.0\"\nedition = \"preview\"\nmemory = \"1GB\"\n",
        );
        let project = Project::open(&host.fs, Path::new(ROOT)).unwrap();
        let options = host.run_options(&project, None, 0, true);
        assert_eq!(options.memory, None);
        assert_eq!(options.cache, Some(125_000_000));
        // A fresh run reads no kept result, and hashes and parses every file again.
        assert!(options.fresh);
        assert_eq!(options.results.map(|use_| use_.fresh), Some(true));
        host.add_file(
            "zeff.toml",
            b"[project]\nname = \"demo\"\nzeff = \"0.11.0\"\nedition = \"preview\"\nmemory = \"1GB\"\ncache = \"64MB\"\n",
        );
        let project = Project::open(&host.fs, Path::new(ROOT)).unwrap();
        assert_eq!(
            host.run_options(&project, None, 0, false).cache,
            Some(64_000_000)
        );
        host.keep_results_from(Some(0));
        assert_eq!(
            host.run_options(&project, None, 0, false)
                .results
                .map(|use_| use_.from_us),
            Some(0)
        );
        // The session of Help's examples keeps nothing and reads nothing kept.
        let examples = Host::examples();
        let project = Project::open(&examples.fs, Path::new(ROOT)).unwrap();
        let options = examples.run_options(&project, None, 0, false);
        assert_eq!(options.results, None);
        assert_eq!(options.cache, None);
        assert_eq!(options.build, None);
        assert!(!options.hash_results && !options.result_keys);
    }

    #[test]
    fn an_import_preview_writes_no_file_and_notes_none_as_a_runs() {
        let host = Host::new("demo");
        host.add_file("data/plain.csv", b"id,wage\n1,10.5\n2,NA\n");
        let asked = Asked::default();
        host.run(
            "scripts/main.zeff",
            "dataset(wages).head(3).save(\"output/three.csv\")\n",
            &asked,
            never,
            &|_| {},
        );
        let mut before = Vec::new();
        files_under(&host.fs, Path::new(ROOT), &mut before);
        // What a run's outcome names of the files written: none of the engine's own folder.
        let noted = |host: &Host| -> Vec<PathBuf> {
            host.fs
                .written()
                .into_iter()
                .filter(|path| !path.starts_with(Path::new(ROOT).join(".zeff")))
                .collect()
        };
        let wrote = noted(&host);
        assert_eq!(wrote.len(), 1, "the run wrote its one file: {wrote:?}");
        for call in [
            "import(\"data/plain.csv\")",
            "import(\"data/plain.csv\", header: false, names: snake)",
            "import(\"data/none.csv\")",
        ] {
            host.preview("scripts/main.zeff", call, 8, "", "");
        }
        let mut after = Vec::new();
        files_under(&host.fs, Path::new(ROOT), &mut after);
        assert_eq!(
            before, after,
            "a preview leaves the project's files as they were"
        );
        assert_eq!(noted(&host), wrote, "and what the last run wrote");
    }
}
