//! The bindings of the WebAssembly build: what the worker script calls, and what it must
//! provide.
//!
//! `wasm-bindgen` generates code that uses `unsafe`, which the rest of the package denies;
//! the permission is given here and nowhere else.
#![allow(unsafe_code)]

use wasm_bindgen::prelude::wasm_bindgen;

/// The machine a report names, as `zeff report-bug` names its own (`aarch64 macos`): the
/// engine's build for the browser, which knows no more of the machine than that.
const PLATFORM: &str = "wasm32 browser";

#[wasm_bindgen]
extern "C" {
    /// The worker script's `zeffHost.event`: one event of the run, as a line of JSON.
    #[wasm_bindgen(js_namespace = zeffHost, js_name = event)]
    fn host_event(json: &str);

    /// The worker script's `zeffHost.cancelled`: whether the interface has set the flag the
    /// two share.
    #[wasm_bindgen(js_namespace = zeffHost, js_name = cancelled)]
    fn host_cancelled() -> bool;

    /// The worker script's `zeffHost.now`: the time by the device's clock, in microseconds
    /// since 1970-01-01 00:00:00 of its local wall clock, with no zone (release 0.5, step 5).
    #[wasm_bindgen(js_namespace = zeffHost, js_name = now, catch)]
    fn host_now() -> Result<f64, wasm_bindgen::JsValue>;
}

/// The device's clock, as the engine's store asks it. A worker script that gives no time, or
/// one that is no number, leaves a project with no clock, as it was until release 0.5.
fn device_clock() -> Option<i64> {
    let micros = host_now().ok()?;
    micros.is_finite().then_some(micros as i64)
}

fn cancelled() -> bool {
    host_cancelled()
}

/// A project in the worker's memory.
#[wasm_bindgen]
pub struct Project {
    host: crate::Host,
}

#[wasm_bindgen]
impl Project {
    #[wasm_bindgen(constructor)]
    pub fn new(name: &str) -> Project {
        let host = crate::Host::new(name);
        // `today()`, `now()` and `timer(…)` of a reader's project read the device's clock,
        // afresh at each asking. The session of Help's examples keeps its fixed clock.
        host.read_clock_from(device_clock);
        Project { host }
    }

    /// Give the project the memory its runs, its filters and its reports may use, in bytes
    /// (Zemp Lite 0.5, step 7): what the app around the engine gives in place of the
    /// browser's own reckoning from the size of the device. A project's own `memory` comes
    /// first. A number that is not above 0 takes it back.
    #[wasm_bindgen(js_name = giveBudget)]
    pub fn give_budget(&self, bytes: f64) {
        self.host.give_budget((bytes > 0.0).then_some(bytes as u64));
    }

    /// Put a file into the project, by its path from the project's folder; `false` for a
    /// path that would leave the project.
    pub fn add_file(&self, path: &str, bytes: &[u8]) -> bool {
        self.host.add_file(path, bytes)
    }

    /// Forget a file of the project, or a folder with all it holds: one the reader renamed,
    /// moved or deleted. Whether there was one to forget.
    pub fn remove(&self, path: &str) -> bool {
        self.host.remove(path)
    }

    /// A file of the project as its bytes, or nothing where there is none of that path.
    pub fn file(&self, path: &str) -> Option<Vec<u8>> {
        self.host.file(path)
    }

    /// Run a script. `device_bytes` is the memory the device reports, or 0 where it reports
    /// none; `width` the width tables are printed at, or 0 for the engine's own; `only`, where
    /// given, the lines of the statements to run alone; `aside`, where true, a run for the
    /// plots of its script alone, which leaves the frames and prints of the last run as they
    /// were (open decision #298); `record`, where true, a run recorded in the project
    /// (release 0.5, step 24); `fresh`, where true, a run that reads no result kept of an
    /// earlier run (step 27). The events go to `zeffHost.event`; the outcome comes back as a
    /// line of JSON.
    #[allow(clippy::too_many_arguments)]
    pub fn run(
        &self,
        script: &str,
        text: &str,
        device_bytes: f64,
        width: u32,
        only: Option<Vec<u32>>,
        aside: Option<bool>,
        record: Option<bool>,
        fresh: Option<bool>,
    ) -> String {
        let asked = crate::Asked {
            device_bytes: (device_bytes > 0.0).then_some(device_bytes as u64),
            width: width as usize,
            only: only.as_deref(),
            aside: aside.unwrap_or(false),
            record: record.unwrap_or(false),
            fresh: fresh.unwrap_or(false),
        };
        self.host
            .run(script, text, &asked, cancelled, &|json| host_event(json))
    }

    /// Rows of a frame of the last run as the data viewer shows it, each cell as the engine
    /// prints it, as a line of JSON: sorted by `sort` (none where it is empty), descending
    /// where `desc` is true, kept to the rows of the last filter where `filtered` is true, and
    /// to the rows a non-empty `search` finds.
    #[allow(clippy::too_many_arguments)]
    pub fn rows(
        &self,
        name: &str,
        offset: u32,
        limit: u32,
        sort: &str,
        desc: bool,
        filtered: bool,
        search: &str,
    ) -> String {
        let shown = crate::Shown {
            sort: (!sort.is_empty()).then_some((sort, desc)),
            filtered,
            search,
        };
        self.host
            .rows(name, offset as usize, limit as usize, &shown)
    }

    /// Whether each statement's result still stands, for the text of a script as it stands
    /// and without a run, as a line of JSON of type `standing` (release 0.5, step 27).
    /// `device_bytes` and `width` are as a run is given them: those of the run whose output
    /// is judged.
    pub fn standing(&self, script: &str, text: &str, device_bytes: f64, width: u32) -> String {
        self.host.standing(
            script,
            text,
            (device_bytes > 0.0).then_some(device_bytes as u64),
            width as usize,
        )
    }

    /// Keep in the result cache every statement that took this many microseconds or more;
    /// a negative figure goes back to the engine's own. For a test (see
    /// `Host::keep_results_from`).
    #[wasm_bindgen(js_name = keepResultsFrom)]
    pub fn keep_results_from(&self, micros: f64) {
        self.host
            .keep_results_from((micros >= 0.0).then_some(micros as i64));
    }

    /// The last output of a script, for its page when a project is opened, as a line of
    /// JSON (release 0.5, step 26); `kept` is the text the interface kept of the run.
    pub fn last_output(&self, script: &str, kept: Option<String>) -> String {
        self.host.last_output(script, kept.as_deref())
    }

    /// The runs recorded in the project, the latest first, as `zeff runs list` gives them,
    /// as a line of JSON (release 0.5, step 25).
    pub fn runs(&self) -> String {
        self.host.runs()
    }

    /// One recorded run, as `zeff runs show` gives it, as a line of JSON.
    pub fn run_shown(&self, run: &str) -> String {
        self.host.run_shown(run)
    }

    /// Two recorded runs compared, as `zeff runs diff` compares them, as a line of JSON.
    pub fn runs_compared(&self, first: &str, second: &str) -> String {
        self.host.runs_compared(first, second)
    }

    /// The replication package this project was opened from, verified as `zeff verify`
    /// verifies one, as a line of JSON (release 0.5, step 31): `shown` is the package's name,
    /// `authors` the runs whose records came in it, one to a line.
    pub fn verify(&self, shown: &str, authors: &str) -> String {
        let authors: Vec<&str> = authors.lines().filter(|run| !run.is_empty()).collect();
        self.host.verify(shown, &authors)
    }

    /// The bug report of a script's failure, as `zeff report-bug` builds it, built in the
    /// worker and sent nowhere, as a line of JSON; the platform is named as the browser.
    pub fn report(&self, script: &str, text: &str) -> String {
        self.host.report(script, text, PLATFORM)
    }

    /// The bindings of a text with their types, as `zeff repl`'s `:vars` lists them, as a
    /// line of JSON.
    pub fn vars(&self, script: &str, text: &str) -> String {
        self.host.vars(script, text)
    }

    /// Keep the viewer's frame to the rows of a condition, as `name.where(condition)` keeps
    /// them, as a line of JSON: the rows of the frame the last run left, stopped before its
    /// next step where the interface has set the flag (release 0.5, step 28).
    pub fn filter(&self, name: &str, condition: &str) -> String {
        self.host.filter(name, condition, cancelled)
    }

    /// A data file read for the import preview by the one statement that binds `call`, apart
    /// from the runs of the page, as a line of JSON (`Host::preview`); with what there is to
    /// choose from in the file `look`, and in its file `member` where it is a zip archive.
    pub fn preview(&self, script: &str, call: &str, rows: u32, look: &str, member: &str) -> String {
        self.host.preview(script, call, rows as usize, look, member)
    }

    /// The help page of a name in this project, as the engine's record of it (open decision
    /// #388), as a line of JSON.
    pub fn help(&self, name: &str) -> String {
        self.host.help(name)
    }

    /// The help page of a name as a script of this project has it: a function of the script's
    /// own first, as a line of JSON.
    #[wasm_bindgen(js_name = helpIn)]
    pub fn help_in(&self, script: &str, text: &str, name: &str) -> String {
        self.host.help_in(script, text, name)
    }

    /// One message of the Language Server Protocol given to the engine's language server;
    /// the bodies of the messages it answers with, as a JSON array of texts.
    pub fn language(&self, body: &str) -> String {
        self.host.language(body)
    }

    /// The plot a statement of the last run made, as an SVG on a page of a size in
    /// millimetres, without a new run, as a line of JSON; not held where the last run was not
    /// of this text. With `screen`, `light` or `dark`, a plot whose script names no theme is
    /// drawn in the theme `screen` in that form (open decision #349, point 4); without it,
    /// every plot in its own theme.
    pub fn plot_svg(
        &self,
        script: &str,
        text: &str,
        line: u32,
        width: f64,
        height: f64,
        screen: Option<String>,
    ) -> String {
        self.host
            .plot_shown(script, text, line, width, height, screen.as_deref())
    }

    /// [`Engine::plot_svg`] under a view, a JSON object of limits and of keys switched off,
    /// with the frame of the layout: where each panel and each key stands on the page (open
    /// decision #350; `Host::plot_seen`).
    #[allow(clippy::too_many_arguments)]
    pub fn plot_seen(
        &self,
        script: &str,
        text: &str,
        line: u32,
        width: f64,
        height: f64,
        screen: Option<String>,
        view: &str,
    ) -> String {
        self.host
            .plot_seen(script, text, line, (width, height), screen.as_deref(), view)
    }

    /// The scene of the plot a statement of the last run made, under a view: every mark in
    /// the units of the data with the row it is drawn from, as a line of JSON
    /// (`Host::plot_scene`).
    pub fn plot_scene(&self, script: &str, text: &str, line: u32, view: &str) -> String {
        self.host.plot_scene(script, text, line, view)
    }

    /// What a script adds to a plot's statement to draw it under a view, as a line of JSON
    /// (`Host::plot_writes`).
    pub fn plot_writes(&self, script: &str, text: &str, line: u32, view: &str) -> String {
        self.host.plot_writes(script, text, line, view)
    }

    /// What each statement of the last run printed, made again at another width without a
    /// new run, as a line of JSON; its statements are `null` where the last run was not of
    /// this text.
    pub fn printed_at(&self, script: &str, text: &str, width: usize) -> String {
        self.host.printed_at(script, text, width)
    }

    /// The engine's check of a text, as `zeff check` makes it, as a line of JSON.
    pub fn check(&self, script: &str, text: &str) -> String {
        self.host.check(script, text)
    }

    /// What each statement of a text needs, from the engine's dependency graph, as a line of
    /// JSON.
    pub fn dependencies(&self, script: &str, text: &str) -> String {
        self.host.dependencies(script, text)
    }

    /// A frame of the last run as the bytes of an Arrow stream, or nothing where no binding
    /// of that name held a frame.
    pub fn frame(&self, name: &str) -> Option<Vec<u8>> {
        self.host.frame(name)
    }
}

/// The statements of a text as the engine reads them, as a line of JSON.
/// The session of an example of Help: a project of its own in the worker's memory, which
/// sees the datasets the engine ships and nothing of the reader's project (see
/// [`crate::Host::examples`]). One is made for each example run, so that nothing is left
/// from one to the next.
#[wasm_bindgen]
pub struct Example {
    host: crate::Host,
    /// The text last run here, whose plots are asked for.
    text: String,
}

impl Default for Example {
    fn default() -> Self {
        Example {
            host: crate::Host::examples(),
            text: String::new(),
        }
    }
}

#[wasm_bindgen]
impl Example {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Example {
        Example::default()
    }

    /// Run the text of an example, as a run of a script goes: the events to
    /// `zeffHost.event`, the outcome as a line of JSON. `device_bytes` and `width` are as
    /// [`Project::run`] has them.
    pub fn run(&mut self, text: &str, device_bytes: f64, width: u32) -> String {
        self.text = text.to_string();
        let asked = crate::Asked {
            device_bytes: (device_bytes > 0.0).then_some(device_bytes as u64),
            width: width as usize,
            only: None,
            aside: false,
            record: false,
            fresh: false,
        };
        self.host
            .run(crate::EXAMPLES_SCRIPT, text, &asked, cancelled, &|json| {
                host_event(json)
            })
    }

    /// The plot a statement of the example made, as an SVG on a page of a size in
    /// millimetres, as a line of JSON; with `screen`, as a plot of a reader's run.
    pub fn plot_svg(&self, line: u32, width: f64, height: f64, screen: Option<String>) -> String {
        self.host.plot_shown(
            crate::EXAMPLES_SCRIPT,
            &self.text,
            line,
            width,
            height,
            screen.as_deref(),
        )
    }
}

/// A replication package as the engine unpacks it (`crate::package_files`): its files, or
/// the engine's sentence where it refuses the package.
#[wasm_bindgen]
pub struct Unpacked {
    files: Vec<(String, Vec<u8>)>,
    said: String,
}

#[wasm_bindgen]
impl Unpacked {
    /// Why the package was refused, in the engine's words; empty where it was unpacked.
    pub fn said(&self) -> String {
        self.said.clone()
    }

    /// How many files it holds.
    pub fn count(&self) -> usize {
        self.files.len()
    }

    /// The name of a file, by its place among the names in order.
    pub fn path(&self, at: usize) -> String {
        self.files
            .get(at)
            .map_or_else(String::new, |file| file.0.clone())
    }

    /// The bytes of that file.
    pub fn bytes(&self, at: usize) -> Vec<u8> {
        self.files
            .get(at)
            .map_or_else(Vec::new, |file| file.1.clone())
    }
}

/// Unpack a replication package as `zeff verify` does, `shown` being the name it is said by.
#[wasm_bindgen(js_name = unpackPackage)]
pub fn unpack_package(archive: &[u8], shown: &str) -> Unpacked {
    match crate::package_files(archive, shown) {
        Ok(files) => Unpacked {
            files,
            said: String::new(),
        },
        Err(said) => Unpacked {
            files: Vec::new(),
            said,
        },
    }
}

#[wasm_bindgen]
pub fn statements(script: &str, text: &str) -> String {
    crate::statements_json(script, text)
}

/// The explained page of a code, as a line of JSON. Named apart from `zeff-web`'s own
/// `explain`, which the engine's browser crate exports into the same module.
#[wasm_bindgen(js_name = explainPage)]
pub fn explain_page(code: &str) -> String {
    crate::explain(code)
}

/// Every code with an explained page, by family, as a line of JSON.
#[wasm_bindgen(js_name = codesExplained)]
pub fn codes_explained() -> String {
    crate::explained_codes()
}

/// The index of the methods, as a line of JSON. Named apart from `zeff-web`'s own `methods`,
/// which the engine's browser crate exports into the same module; so are the three below.
#[wasm_bindgen(js_name = methodsIndex)]
pub fn methods_index() -> String {
    crate::methods_index()
}

/// The page of a method, by its name or its file name, as a line of JSON.
#[wasm_bindgen(js_name = methodPage)]
pub fn method_page(name: &str) -> String {
    crate::method_page(name)
}

/// The pages of the language, as a line of JSON.
#[wasm_bindgen(js_name = languageIndex)]
pub fn language_index() -> String {
    crate::language_index()
}

/// A page of the language, by its name, its file name or a word of the language, as a line
/// of JSON.
#[wasm_bindgen(js_name = languagePage)]
pub fn language_page(name: &str) -> String {
    crate::language_page(name)
}

/// The index of the help, as a line of JSON: the packages, their functions and the datasets.
#[wasm_bindgen(js_name = helpIndex)]
pub fn help_index() -> String {
    crate::help_index()
}

/// The version of the Zeff engine in the worker.
#[wasm_bindgen(js_name = engineVersion)]
pub fn engine_version() -> String {
    crate::engine_version().to_string()
}
