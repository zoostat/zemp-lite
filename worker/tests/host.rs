//! The host of Zemp's worker, tested natively: the project in memory and its runs, as the
//! engine's own browser build has them, and the one thing added here, a file of the project
//! given back. The worker script that carries these as messages is tested under Node
//! (`js/worker.test.mjs`).

use serde_json::Value;
use std::cell::RefCell;
use zemp_worker::{
    Asked, Host, Shown, engine_version, explain, explained_codes, help_index, language_index,
    language_page, method_page, methods_index, only, statements, statements_json,
};

fn never() -> bool {
    false
}

/// A run with what it told, line by line, and its outcome.
fn run(host: &Host, text: &str) -> (Vec<String>, String) {
    let told: RefCell<Vec<String>> = RefCell::default();
    let done = host.run(
        "scripts/main.zeff",
        text,
        &Asked::default(),
        never,
        &|json| {
            told.borrow_mut().push(json.to_string());
        },
    );
    (told.into_inner(), done)
}

#[test]
fn the_engine_is_the_released_one() {
    assert_eq!(engine_version(), "0.11.0");
}

#[test]
fn the_engine_built_whole_waits_for_no_file_of_its_build_and_takes_none() {
    // Built as these tests build it, the engine has its help pages, its sample datasets and
    // its readers inside (Zeff 0.11.0; open decision #384, point 2). The engine a browser is
    // sent is without them, and is given them as three files: `tests/files.rs`.
    let said = |line: String| -> Value { serde_json::from_str(&line).unwrap() };
    assert_eq!(said(zeff_web::help_file())["waiting"], 0);
    assert_eq!(said(zeff_web::data_file())["waiting"], false);
    assert_eq!(said(zeff_web::readers_file())["waiting"], false);
    for refused in [
        zeff_web::supply_help(b""),
        zeff_web::supply_data(b""),
        zeff_web::supply_readers(b"", |_, _| zeff_columns::readers::Crossing::NoRoom),
    ] {
        let refused = said(refused);
        assert_eq!(refused["type"], "error", "{refused}");
    }
    assert!(!zeff_web::readers_wanted("data/firms.parquet", b"PAR1"));
}

#[test]
fn a_run_tells_each_event_as_a_line_of_json_and_gives_its_outcome() {
    let host = Host::new("demo");
    let (told, done) = run(&host, "print(\"one\")\nlet a = 2\n");
    assert_eq!(
        told,
        [
            r#"{"type": "started", "statement": 1, "of": 2, "line": 1}"#,
            r#"{"type": "output", "stdout": "one\n", "stderr": ""}"#,
            r#"{"type": "finished", "statement": 1, "of": 2, "line": 1, "failed": false}"#,
            r#"{"type": "started", "statement": 2, "of": 2, "line": 2}"#,
            r#"{"type": "finished", "statement": 2, "of": 2, "line": 2, "failed": false}"#,
        ]
    );
    assert_eq!(
        done,
        concat!(
            r#"{"type": "done", "exit_code": 0, "stdout": "one\n", "stderr": "", "statements": ["#,
            // A statement that gives nothing has no type: the engine names the type of a
            // result, and `print` has none (until release 0.3 the worker wrote `Nothing` here,
            // from the checked program).
            r#"{"line": 1, "end": 1, "kind": "statement", "name": null, "type": null, "ran": true, "cached": false, "stdout": "one\n", "stderr": "", "frame": null, "memory": null, "rows": null, "columns": null, "length": null, "n": null, "error": null}, "#,
            r#"{"line": 2, "end": 2, "kind": "statement", "name": "a", "type": "Int", "ran": true, "cached": false, "stdout": "", "stderr": "", "frame": null, "memory": null, "rows": null, "columns": null, "length": null, "n": null, "error": null}"#,
            r#"], "frames": [], "plots": [], "written": [], "recorded": [], "let_go": []}"#
        )
    );
}

#[test]
fn a_file_put_into_the_project_is_read_by_a_run_and_given_back() {
    let host = Host::new("demo");
    assert!(host.add_file("data/pay.csv", b"id,wage\n1,23.5\n2,19\n3,31.25\n"));
    // A leading slash is the project's folder all the same.
    assert!(host.add_file("/data/more.csv", b"id\n7\n"));
    let (_, done) = run(
        &host,
        "print(import(\"data/pay.csv\").mean(wage))\nprint(import(\"data/more.csv\").n_rows())\n",
    );
    assert!(done.contains(r#""stdout": "24.58333\n1\n""#), "{done}");
    assert_eq!(
        host.file("data/pay.csv").as_deref(),
        Some(&b"id,wage\n1,23.5\n2,19\n3,31.25\n"[..])
    );
    assert_eq!(
        host.file("/data/more.csv").as_deref(),
        Some(&b"id\n7\n"[..])
    );
    // The manifest the host wrote is a file of the project like any other.
    let manifest = String::from_utf8(host.file("zeff.toml").unwrap()).unwrap();
    assert!(manifest.contains("zeff = \"0.11.0\""), "{manifest}");
}

#[test]
fn a_figure_a_run_exports_is_given_back_as_the_file_it_wrote() {
    let host = Host::new("demo");
    let script = "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n\
                  let p = pay.plot(x: educ, y: wage).points()\n\
                  p.export(\"output/figure.svg\", size: [120, 80])\n";
    let (_, done) = run(&host, script);
    assert!(done.contains(r#""exit_code": 0"#), "{done}");
    let figure = String::from_utf8(host.file("output/figure.svg").unwrap()).unwrap();
    assert!(
        figure.starts_with("<svg") || figure.starts_with("<?xml"),
        "{}",
        &figure[..80]
    );
    assert!(figure.trim_end().ends_with("</svg>"));
    // The same script gives the same bytes: a figure is a function of the script alone.
    let again = Host::new("demo");
    run(&again, script);
    assert_eq!(again.file("output/figure.svg").unwrap(), figure.as_bytes());
    // A size of another shape gives another figure.
    run(
        &again,
        &script.replace("size: [120, 80]", "size: [80, 120]"),
    );
    assert_ne!(again.file("output/figure.svg").unwrap(), figure.as_bytes());
}

/// The files a run's outcome says it wrote.
fn written(done: &str) -> Vec<String> {
    let outcome: Value = serde_json::from_str(done).unwrap();
    outcome["written"]
        .as_array()
        .unwrap()
        .iter()
        .map(|path| path.as_str().unwrap().to_string())
        .collect()
}

#[test]
fn a_runs_outcome_names_the_files_it_wrote_and_no_others() {
    let host = Host::new("demo");
    // A file the interface puts in is not a file a run wrote.
    assert!(host.add_file("data/pay.csv", b"id,wage\n1,23.5\n2,19\n3,31.25\n"));
    let (_, done) = run(&host, "print(import(\"data/pay.csv\").mean(wage))\n");
    assert_eq!(written(&done), Vec::<String>::new(), "{done}");
    // A figure exported and a frame saved, each named by its path from the project's folder.
    let script = "let pay = import(\"data/pay.csv\")\n\
                  pay.plot(x: id, y: wage).points().export(\"output/pay.svg\", size: [120, 80])\n\
                  pay.save(\"output/pay.csv\")\n";
    let (_, done) = run(&host, script);
    assert!(done.contains(r#""exit_code": 0"#), "{done}");
    assert_eq!(written(&done), ["output/pay.csv", "output/pay.svg"]);
    // Each is there to be read, as the run wrote it.
    assert!(host.file("output/pay.svg").is_some());
    let saved = String::from_utf8(host.file("output/pay.csv").unwrap()).unwrap();
    assert!(saved.starts_with("id,wage\n"), "{saved}");
    // The next run names what it wrote itself: nothing of the run before.
    let (_, done) = run(&host, "print(1)\n");
    assert_eq!(written(&done), Vec::<String>::new());
    // A run that writes a file again names it again; the engine's own folder is never named.
    let (_, done) = run(&host, script);
    assert_eq!(written(&done), ["output/pay.csv", "output/pay.svg"]);
    assert!(written(&done).iter().all(|path| !path.starts_with(".zeff")));
    // A run that stops at an error names what it wrote before it.
    let (_, done) = run(
        &host,
        "import(\"data/pay.csv\").save(\"output/first.csv\")\nerror(\"stop\")\n",
    );
    assert!(done.contains(r#""exit_code": 1"#), "{done}");
    assert_eq!(written(&done), ["output/first.csv"]);
}

#[test]
fn a_file_or_a_folder_forgotten_is_gone_for_the_engine_and_the_last_runs_frames_are_kept() {
    let host = Host::new("demo");
    assert!(host.add_file("data/pay.csv", b"id,wage\n1,23.5\n2,19\n3,31.25\n"));
    assert!(host.add_file("data/old/a.csv", b"id\n1\n"));
    assert!(host.add_file("data/old/deep/b.csv", b"id\n2\n"));
    let reads = "let pay = import(\"data/pay.csv\")\nprint(pay.mean(wage))\n";
    let (_, done) = run(&host, reads);
    assert!(done.contains(r#""stdout": "24.58333\n""#), "{done}");
    // Forgotten, the file is not there: not to be read back, and not for a script that names it.
    assert!(host.remove("data/pay.csv"));
    assert_eq!(host.file("data/pay.csv"), None);
    // The frame the last run left is still given: forgetting a file ends no run's results.
    assert!(host.frame("pay").is_some());
    let (_, done) = run(&host, reads);
    assert!(done.contains(r#""exit_code": 1"#), "{done}");
    assert!(
        done.contains("Z0701") || done.contains("data/pay.csv"),
        "{done}"
    );
    // Its neighbours are as they were.
    assert_eq!(
        host.file("data/old/a.csv").as_deref(),
        Some(&b"id\n1\n"[..])
    );
    // Put in again, under its name or another, it is there again.
    assert!(host.add_file("data/wages.csv", b"id,wage\n1,10\n"));
    assert!(host.add_file("data/pay.csv", b"id,wage\n1,40\n"));
    let (_, done) = run(&host, reads);
    assert!(done.contains(r#""stdout": "40\n""#), "{done}");
    // A file a run wrote is forgotten the same way, and written again by the next run.
    let writes = "import(\"data/pay.csv\").save(\"kept.csv\")\n";
    let (_, done) = run(&host, writes);
    assert_eq!(written(&done), ["output/kept.csv"]);
    assert!(host.remove("output/kept.csv"));
    assert_eq!(host.file("output/kept.csv"), None);
    let (_, done) = run(&host, "print(1)\n");
    assert_eq!(written(&done), Vec::<String>::new());
    let (_, done) = run(&host, writes);
    assert_eq!(written(&done), ["output/kept.csv"]);
    assert!(host.file("output/kept.csv").is_some());
    // A folder goes with all it holds.
    assert!(host.remove("data/old"));
    assert_eq!(host.file("data/old/a.csv"), None);
    assert_eq!(host.file("data/old/deep/b.csv"), None);
    assert_eq!(
        host.file("data/wages.csv").as_deref(),
        Some(&b"id,wage\n1,10\n"[..])
    );
    // What is not there, the manifest, and a path that leaves the project are not forgotten.
    assert!(!host.remove("data/none.csv"));
    assert!(!host.remove("data/old"));
    assert!(!host.remove("zeff.toml"));
    assert!(!host.remove("../secret"));
    assert!(!host.remove(""));
    assert!(host.file("zeff.toml").is_some());
}

#[test]
fn a_file_that_is_not_there_and_a_path_that_leaves_the_project_give_nothing() {
    let host = Host::new("demo");
    assert_eq!(host.file("output/none.svg"), None);
    // A folder is not a file.
    assert!(host.add_file("data/pay.csv", b"id\n1\n"));
    assert_eq!(host.file("data"), None);
    // Nothing above the project is read or written, however the path is spelt.
    for path in ["../secret", "data/../../secret", "/../secret", "", "/", "."] {
        assert_eq!(host.file(path), None, "{path:?}");
        assert!(!host.add_file(path, b"x"), "{path:?}");
    }
}

#[test]
fn a_frame_of_the_last_run_is_given_as_an_arrow_stream() {
    let host = Host::new("demo");
    let (_, done) = run(
        &host,
        "let pay = frame(region = [\"north\", \"south\"], wage = [23.5, NA])\nlet n = pay.n_rows()\n",
    );
    assert!(
        done.ends_with(
            r#""frames": [{"name": "pay", "rows": 2, "variables": 2}], "plots": [], "written": [], "recorded": [], "let_go": []}"#
        ),
        "{done}"
    );
    let bytes = host.frame("pay").unwrap();
    assert_eq!(&bytes[..4], [0xff, 0xff, 0xff, 0xff]);
    assert_eq!(host.frame("n"), None);
}

/// A script of the repository and what `zeff run` of the released 0.10.0 printed and said for
/// it, run through the host: the two must be the same, byte for byte, as the run goes and in
/// its outcome; the outcome is given back.
fn prints_as_zeff_run(host: &Host, script: &str, text: &str, stdout: &str, stderr: &str) -> String {
    let asked = Asked::default();
    let told = RefCell::new(Vec::new());
    let done = host.run(script, text, &asked, never, &|line| {
        told.borrow_mut().push(line.to_string())
    });
    let told = told.into_inner();
    let piece = |key: &str| -> String {
        told.iter()
            .filter(|line| line.starts_with(r#"{"type": "output""#))
            .map(|line| field(line, key))
            .collect()
    };
    assert_eq!(piece("stdout"), stdout, "{script}");
    assert_eq!(piece("stderr"), stderr, "{script}");
    assert_eq!(field(&done, "stdout"), stdout, "{script}");
    assert_eq!(field(&done, "stderr"), stderr, "{script}");
    assert!(done.contains(r#""exit_code": 0"#), "{script}: {done}");
    done
}

/// The example of the tests (`tests/scripts/example/`, the Scratch project's example of
/// release 0.1), run through the host: what it prints and says is what `zeff run` printed.
#[test]
fn the_example_prints_what_zeff_run_prints() {
    let host = Host::new("scratch");
    let done = prints_as_zeff_run(
        &host,
        "scripts/main.zeff",
        &read("tests/scripts/example/scripts/main.zeff"),
        &read("tests/scripts/example/expected/stdout.txt"),
        &read("tests/scripts/example/expected/stderr.txt"),
    );
    assert!(
        done.contains(r#"{"name": "wages", "rows": 18412, "variables": "#),
        "{done}"
    );
}

/// The three scripts of the Scratch project a first visitor opens (`tests/sandbox/`): the
/// returns to schooling, the engine's own sample on instrumental variables, and the showcase of
/// plots, each printing what `zeff run` of the released 0.10.0 printed for it.
#[test]
fn the_scratch_projects_scripts_print_what_zeff_run_prints() {
    let host = Host::new("scratch");
    for name in ["main", "instruments", "plots"] {
        prints_as_zeff_run(
            &host,
            &format!("scripts/{name}.zeff"),
            &read(&format!("tests/sandbox/scripts/{name}.zeff")),
            &read(&format!("tests/sandbox/expected/{name}.stdout")),
            &read(&format!("tests/sandbox/expected/{name}.stderr")),
        );
    }
    // The table the sample's last section exports is written into the project.
    assert!(host.file("output/table_iv.tex").is_some());
}

/// The text a line of JSON holds under `key`, read back from its JSON form: enough of a
/// reader for the escapes the engine writes in a text.
fn field(line: &str, key: &str) -> String {
    let mark = format!("\"{key}\": \"");
    let start = line.find(&mark).unwrap() + mark.len();
    let mut text = String::new();
    let mut letters = line[start..].chars();
    while let Some(letter) = letters.next() {
        match letter {
            '"' => return text,
            '\\' => match letters.next().unwrap() {
                'n' => text.push('\n'),
                't' => text.push('\t'),
                'r' => text.push('\r'),
                'u' => {
                    let code: String = letters.by_ref().take(4).collect();
                    text.push(char::from_u32(u32::from_str_radix(&code, 16).unwrap()).unwrap());
                }
                other => text.push(other),
            },
            other => text.push(other),
        }
    }
    panic!("the text under `{key}` does not end");
}

/// A run at a width of `width` characters, its outcome read as JSON.
fn run_at(host: &Host, text: &str, width: usize) -> Value {
    let asked = Asked {
        width,
        ..Asked::default()
    };
    let done = host.run("scripts/main.zeff", text, &asked, never, &|_| {});
    serde_json::from_str(&done).unwrap()
}

/// The file of this repository at `path`, as text.
fn read(path: &str) -> String {
    std::fs::read_to_string(format!("{}/../{path}", env!("CARGO_MANIFEST_DIR"))).unwrap()
}

#[test]
fn the_statements_of_a_text_are_the_engines_from_their_first_line_to_their_last() {
    let text = "// a comment\n\nlet a = 1\nlet b = dataset(wages)\n    .where(year == 2010)\n\n    .add(y = 1)\n\nfn twice(x: Float) -> Float {\n    x * 2\n}\nb\n";
    let found: Vec<(u32, u32, &str)> = statements("scripts/main.zeff", text)
        .iter()
        .map(|one| (one.line, one.end, one.kind))
        .collect();
    assert_eq!(
        found,
        [
            (3, 3, "statement"),
            (4, 7, "statement"),
            (9, 11, "function"),
            (12, 12, "statement")
        ]
    );
    let json: Value = serde_json::from_str(&statements_json("scripts/main.zeff", text)).unwrap();
    assert_eq!(json["type"], "statements");
    assert_eq!(json["statements"][1]["end"], 7);
    // A text with nothing in it has no statements, and one that does not parse is read as far
    // as the engine reads it.
    assert!(statements("scripts/main.zeff", "").is_empty());
    assert!(statements("scripts/main.zeff", "// only a comment\n").is_empty());
}

#[test]
fn each_statement_of_the_example_has_what_it_printed_what_it_made_and_its_size() {
    let host = Host::new("scratch");
    let text = read("tests/scripts/example/scripts/main.zeff");
    let done = run_at(&host, &text, 0);
    let each = done["statements"].as_array().unwrap();
    let lines: Vec<u64> = each
        .iter()
        .map(|one| one["line"].as_u64().unwrap())
        .collect();
    assert_eq!(lines, [4, 5, 8, 12, 13, 16, 17, 20, 21]);
    assert!(each.iter().all(|one| one["ran"] == true));
    // What each printed and said, put together in order, is what the whole run printed and
    // said, which is what `zeff run` prints and says.
    let joined = |key: &str| -> String {
        each.iter()
            .map(|one| one[key].as_str().unwrap().to_string())
            .collect()
    };
    assert_eq!(
        joined("stdout"),
        read("tests/scripts/example/expected/stdout.txt")
    );
    assert_eq!(
        joined("stderr"),
        read("tests/scripts/example/expected/stderr.txt")
    );
    // The name a `let` binds and the type the engine names; a frame with its size.
    let wages = &each[0];
    assert_eq!(wages["name"], "wages");
    assert_eq!(wages["type"], "Frame");
    assert_eq!(wages["frame"]["rows"], 18412);
    assert!(wages["memory"]["own"].as_u64().unwrap() > 0);
    assert_eq!(each[1]["name"], "w2010");
    assert_eq!(each[1]["frame"]["rows"], done["frames"][1]["rows"]);
    assert_eq!(each[2]["name"], Value::Null);
    assert_eq!(each[2]["type"], "Table");
    assert_eq!(each[3]["name"], "fit");
    assert_eq!(each[3]["frame"], Value::Null);
    assert_eq!(each[5]["type"], "Plot");
    assert!(each[3]["type"].as_str().unwrap().len() > 1, "{}", each[3]);
    // The dimensions are the engine's own facts of each result (open decision #175, C5; Zeff
    // 0.9.0): a frame's rows and columns, a table's, and the observations of a fit, which is
    // the N its print gives.
    assert_eq!(wages["rows"], 18412);
    assert_eq!(wages["columns"], 11);
    assert_eq!(wages["frame"]["variables"], 11);
    assert_eq!(each[1]["rows"], 537);
    assert_eq!(each[2]["rows"], 8);
    assert_eq!(each[2]["columns"], 8);
    assert_eq!(each[2]["n"], Value::Null);
    assert_eq!(each[3]["type"], "RegFit");
    assert_eq!(each[3]["n"], 18179);
    assert_eq!(each[3]["rows"], Value::Null);
    assert!(
        each[4]["stdout"].as_str().unwrap().contains("N = 18,179"),
        "{}",
        each[4]["stdout"]
    );
    assert!(each.iter().all(|one| one["error"] == Value::Null));
}

#[test]
fn a_statement_s_result_is_the_engines_own_fact_of_it_for_each_kind_of_result() {
    // tests/scripts/binary.zeff: a frame, a fit bound and printed, a table, three results of
    // tests, a plot, and a statement that stops the run.
    let host = Host::new("demo");
    let done = run_at(&host, &read("tests/scripts/binary.zeff"), 0);
    let each = done["statements"].as_array().unwrap();
    let facts: Vec<(Value, Value, Value)> = each
        .iter()
        .map(|one| (one["name"].clone(), one["type"].clone(), one["n"].clone()))
        .collect();
    let fact = |name: Option<&str>, ty: Option<&str>, n: Option<u64>| {
        (
            name.map_or(Value::Null, Value::from),
            ty.map_or(Value::Null, Value::from),
            n.map_or(Value::Null, Value::from),
        )
    };
    assert_eq!(
        facts,
        [
            fact(Some("wages"), Some("Frame"), None),
            fact(Some("lg"), Some("GlmFit"), Some(18390)),
            fact(None, Some("GlmFit"), Some(18390)),
            fact(None, Some("Table"), None),
            fact(None, Some("TestResult"), Some(18390)),
            fact(None, Some("TestResult"), Some(18390)),
            fact(Some("roc"), Some("TestResult"), Some(18390)),
            fact(None, Some("Plot"), None),
            fact(Some("apart"), Some("Frame"), None),
            // The fit that fails gives no result, and the statement after it did not run.
            fact(None, None, None),
            fact(None, None, None),
        ]
    );
    assert_eq!(each[3]["rows"], 4);
    assert_eq!(each[3]["columns"], 6);
    assert_eq!(each[8]["frame"]["rows"], 6);
    // The statement that stopped the run carries the engine's record of the error, as fields.
    let error = &each[9]["error"];
    assert_eq!(error["code"], "Z0803");
    assert_eq!(error["severity"], "error");
    assert_eq!(
        error["message"],
        "glm: `dose` perfectly predicts `cured` (separation)"
    );
    assert_eq!(error["span"]["line"], 10);
    assert_eq!(each[9]["ran"], true);
    assert_eq!(each[10]["ran"], false);
    assert_eq!(each[10]["error"], Value::Null);
}

#[test]
fn a_run_prints_at_the_width_asked_as_zeff_run_does() {
    let text = read("tests/scripts/example/scripts/main.zeff");
    for width in [40, 80] {
        let host = Host::new("scratch");
        let done = run_at(&host, &text, width);
        assert_eq!(
            done["stdout"].as_str().unwrap(),
            read(&format!("tests/scripts/widths/example-{width}.stdout")),
            "at {width}"
        );
        assert_eq!(
            done["stderr"].as_str().unwrap(),
            read(&format!("tests/scripts/widths/example-{width}.stderr")),
            "at {width}"
        );
        let joined: String = done["statements"]
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["stdout"].as_str().unwrap().to_string())
            .collect();
        assert_eq!(joined, done["stdout"].as_str().unwrap());
    }
    // 0 is the engine's own width, 118.
    let host = Host::new("scratch");
    assert_eq!(
        run_at(&host, &text, 0)["stdout"].as_str().unwrap(),
        run_at(&host, &text, 118)["stdout"].as_str().unwrap()
    );
}

#[test]
fn a_statement_after_the_one_that_failed_is_listed_as_not_run() {
    let host = Host::new("demo");
    let done = run_at(&host, &read("tests/scripts/error.zeff"), 0);
    let each = done["statements"].as_array().unwrap();
    let failed = each
        .iter()
        .position(|one| one["stderr"].as_str().unwrap().contains("error["))
        .unwrap();
    assert!(each[..=failed].iter().all(|one| one["ran"] == true));
    assert!(each[failed + 1..].iter().all(|one| one["ran"] == false));
    assert!(
        failed + 1 < each.len(),
        "the test script has a statement after its error"
    );
    assert_eq!(
        done["stderr"].as_str().unwrap(),
        read("tests/scripts/error.stderr")
    );
}

#[test]
fn a_refused_script_runs_nothing_and_lists_its_statements() {
    let host = Host::new("demo");
    let done = run_at(&host, &read("tests/scripts/refused.zeff"), 0);
    let each = done["statements"].as_array().unwrap();
    assert!(!each.is_empty());
    assert!(each.iter().all(|one| one["ran"] == false));
    assert_eq!(
        done["stderr"].as_str().unwrap(),
        read("tests/scripts/refused.stderr")
    );
}

#[test]
fn the_check_finds_what_zeff_check_finds_and_says_it_the_same_way() {
    for name in ["plain", "warning", "error", "refused", "binary"] {
        let host = Host::new("demo");
        let checked: Value = serde_json::from_str(&host.check(
            "scripts/main.zeff",
            &read(&format!("tests/scripts/{name}.zeff")),
        ))
        .unwrap();
        assert_eq!(checked["type"], "checked");
        let said = checked["said"].as_str().unwrap();
        assert_eq!(
            said,
            read(&format!("tests/scripts/check/{name}.stderr")),
            "{name}"
        );
        // Its two parts: what it found, then its last line.
        let found = checked["found"].as_str().unwrap();
        let summary = checked["summary"].as_str().unwrap();
        assert!(said.starts_with(found), "{name}");
        assert!(said.ends_with(&format!("{summary}\n")), "{name}");
        let refused = name == "refused";
        assert_eq!(checked["exit_code"], i32::from(refused), "{name}");
        // A record for every message it wrote, an error among them only where it refused.
        let records = checked["findings"].as_array().unwrap();
        let messages = said
            .lines()
            .filter(|line| {
                ["error", "warning", "note"]
                    .iter()
                    .any(|kind| line.starts_with(kind))
            })
            .count();
        assert_eq!(records.len(), messages, "{name}");
        assert_eq!(
            records.iter().any(|one| one["severity"] == "error"),
            refused,
            "{name}"
        );
    }
    let host = Host::new("demo");
    let checked: Value =
        serde_json::from_str(&host.check("scripts/main.zeff", &read("tests/scripts/refused.zeff")))
            .unwrap();
    let finding = &checked["findings"][0];
    assert_eq!(finding["code"], "Z0103");
    assert_eq!(finding["severity"], "error");
}

/// What each statement of `text` needs, by the line it begins on, as lines.
fn needs(text: &str) -> Vec<(u64, Vec<u64>)> {
    let host = Host::new("demo");
    let graph: Value = serde_json::from_str(&host.dependencies("scripts/main.zeff", text)).unwrap();
    assert_eq!(graph["type"], "dependencies");
    graph["statements"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| {
            (
                one["line"].as_u64().unwrap(),
                one["needs"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|line| line.as_u64().unwrap())
                    .collect(),
            )
        })
        .collect()
}

#[test]
fn what_a_statement_needs_is_the_engines_dependency_graph() {
    // Each statement needs itself and what it reads, and theirs; nothing else.
    assert_eq!(
        needs("let a = 1\nlet b = 2\nlet c = a + 1\nprint(c)\nprint(b)\n"),
        [
            (1, vec![1]),
            (2, vec![2]),
            (3, vec![1, 3]),
            (4, vec![1, 3, 4]),
            (5, vec![2, 5])
        ]
    );
    // A later `let` of the same name shadows the earlier: a statement reads the one above it.
    assert_eq!(
        needs("let a = 1\nprint(a)\nlet a = 2\nprint(a)\n"),
        [(1, vec![1]), (2, vec![1, 2]), (3, vec![3]), (4, vec![3, 4])]
    );
    // A seed set earlier is kept for every statement after it, since the graph cannot tell
    // which statements draw.
    assert_eq!(
        needs("let n = 3\nseed(7)\nlet x = draw(normal(), n)\nprint(1)\n"),
        [
            (1, vec![1]),
            (2, vec![2]),
            (3, vec![1, 2, 3]),
            (4, vec![2, 4])
        ]
    );
    // A chain over several lines is one statement, known by its first line.
    assert_eq!(
        needs("let w = dataset(wages)\n    .where(year == 2010)\nw.summary([wage])\n"),
        [(1, vec![1]), (3, vec![1, 3])]
    );
}

#[test]
fn a_run_of_chosen_statements_runs_them_alone_and_prints_what_the_whole_run_prints_for_them() {
    let text = read("tests/scripts/example/scripts/main.zeff");
    let whole = run_at(&Host::new("scratch"), &text, 0);
    // The summary at line 8 needs the frames of lines 4 and 5.
    let lines: [u32; 3] = [4, 5, 8];
    let host = Host::new("scratch");
    let asked = Asked {
        only: Some(&lines),
        ..Asked::default()
    };
    let done: Value =
        serde_json::from_str(&host.run("scripts/main.zeff", &text, &asked, never, &|_| {}))
            .unwrap();
    assert_eq!(done["exit_code"], 0, "{}", done["stderr"]);
    let ran: Vec<u64> = done["statements"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| one["line"].as_u64().unwrap())
        .collect();
    assert_eq!(ran, lines.map(u64::from));
    for one in done["statements"].as_array().unwrap() {
        let same = whole["statements"]
            .as_array()
            .unwrap()
            .iter()
            .find(|other| other["line"] == one["line"])
            .unwrap();
        assert_eq!(one["stdout"], same["stdout"], "line {}", one["line"]);
        assert_eq!(one["stderr"], same["stderr"], "line {}", one["line"]);
    }
    // The text run keeps every line where it was, with the others blanked.
    let blanked = only("scripts/main.zeff", &text, &lines);
    assert_eq!(blanked.lines().count(), text.lines().count());
    assert!(blanked.lines().nth(11).unwrap().trim().is_empty());
    assert_eq!(blanked.lines().nth(7), text.lines().nth(7));
    assert_eq!(blanked.lines().next(), text.lines().next());
}

#[test]
fn a_codes_explained_page_is_what_zeff_explain_prints() {
    let page: Value = serde_json::from_str(&explain("W0201")).unwrap();
    assert_eq!(page["type"], "explained");
    assert_eq!(
        page["page"]["text"].as_str().unwrap(),
        read("tests/scripts/explain-W0201.txt")
    );
    // The link a diagnostic carries, in either case, finds the same page.
    let linked: Value = serde_json::from_str(&explain("zeff://explain/w0201")).unwrap();
    assert_eq!(linked["page"]["code"], "W0201");
    let none: Value = serde_json::from_str(&explain("Q9999")).unwrap();
    assert_eq!(none["type"], "error");
    let codes: Value = serde_json::from_str(&explained_codes()).unwrap();
    assert_eq!(codes["type"], "codes");
    assert!(
        codes["families"]
            .as_array()
            .unwrap()
            .iter()
            .flat_map(|family| family["codes"].as_array().unwrap())
            .any(|code| code["code"] == "W0201")
    );
}

/// The methods and the pages of the language (#211, stage 2), as the engine gives them: the
/// index of each, and every page of each index opened by its file name; a page found by its
/// name and, for the language, by a word of the language; and an error for a name none has.
#[test]
fn the_methods_and_the_language_are_given_with_every_page() {
    let methods: Value = serde_json::from_str(&methods_index()).unwrap();
    assert_eq!(methods["type"], "methods");
    assert_eq!(methods["version"], engine_version());
    let topics = methods["topics"].as_array().unwrap();
    let mut count = 0;
    for topic in topics {
        for method in topic["methods"].as_array().unwrap() {
            let page: Value =
                serde_json::from_str(&method_page(method["slug"].as_str().unwrap())).unwrap();
            assert_eq!(page["type"], "method", "{method}");
            assert_eq!(page["page"]["name"], method["name"]);
            assert_eq!(page["page"]["topic"], topic["name"]);
            count += 1;
        }
    }
    assert_eq!((topics.len(), count), (17, 98));
    let named: Value = serde_json::from_str(&method_page("Adjustment sets")).unwrap();
    assert_eq!(named["page"]["slug"], "adjustment-sets");
    let none: Value = serde_json::from_str(&method_page("Nothing of the kind")).unwrap();
    assert_eq!(none["type"], "error");

    let language: Value = serde_json::from_str(&language_index()).unwrap();
    assert_eq!(language["type"], "language");
    let pages = language["pages"].as_array().unwrap();
    assert_eq!(pages.len(), 18);
    for one in pages {
        let page: Value =
            serde_json::from_str(&language_page(one["slug"].as_str().unwrap())).unwrap();
        assert_eq!(page["type"], "language_page", "{one}");
        assert_eq!(page["page"]["name"], one["name"]);
    }
    let by_word: Value = serde_json::from_str(&language_page("NA")).unwrap();
    assert_eq!(by_word["page"]["name"], "Missing values");
    let none: Value = serde_json::from_str(&language_page("Nothing of the kind")).unwrap();
    assert_eq!(none["type"], "error");
}

/// A message of the Language Server Protocol, as an editor sends it.
fn rpc(id: Option<u64>, method: &str, params: Value) -> String {
    let mut message = serde_json::json!({ "jsonrpc": "2.0", "method": method, "params": params });
    if let Some(id) = id {
        message["id"] = serde_json::json!(id);
    }
    message.to_string()
}

/// What the language server answers a message with, each message read as JSON.
fn ask(host: &Host, message: &str) -> Vec<Value> {
    let answered: Vec<String> = serde_json::from_str(&host.language(message)).unwrap();
    answered
        .iter()
        .map(|one| serde_json::from_str(one).unwrap())
        .collect()
}

#[test]
fn the_engines_language_server_answers_an_editor_over_the_project_in_memory() {
    let host = Host::new("demo");
    let uri = "file:///project/scripts/main.zeff";
    let started = ask(
        &host,
        &rpc(
            Some(1),
            "initialize",
            serde_json::json!({ "capabilities": {} }),
        ),
    );
    assert_eq!(started[0]["id"], 1);
    assert!(started[0]["result"]["capabilities"]["hoverProvider"] != Value::Null);
    ask(&host, &rpc(None, "initialized", serde_json::json!({})));
    // A document opened with a mistake: the checker's diagnostics come straight back.
    let text = "let w = dataset(wages)\nlet z = nosuch(3)\nw.summary([wage])\n";
    let told = ask(
        &host,
        &rpc(
            None,
            "textDocument/didOpen",
            serde_json::json!({ "textDocument": { "uri": uri, "languageId": "zeff", "version": 1, "text": text } }),
        ),
    );
    let published = told
        .iter()
        .find(|one| one["method"] == "textDocument/publishDiagnostics")
        .unwrap();
    let diagnostics = published["params"]["diagnostics"].as_array().unwrap();
    assert!(diagnostics.iter().any(|one| one["code"] == "Z0103"));
    // What is known of the word under the cursor: `summary`, a function with its page.
    let hover = ask(
        &host,
        &rpc(
            Some(2),
            "textDocument/hover",
            serde_json::json!({ "textDocument": { "uri": uri }, "position": { "line": 2, "character": 4 } }),
        ),
    );
    assert_eq!(hover[0]["id"], 2);
    assert!(
        hover[0]["result"]["contents"]
            .to_string()
            .contains("summary"),
        "{}",
        hover[0]
    );
    // Completion after `w.`: the methods of a frame.
    let changed = "let w = dataset(wages)\nw.\n";
    ask(
        &host,
        &rpc(
            None,
            "textDocument/didChange",
            serde_json::json!({ "textDocument": { "uri": uri, "version": 2 }, "contentChanges": [{ "text": changed }] }),
        ),
    );
    let offered = ask(
        &host,
        &rpc(
            Some(3),
            "textDocument/completion",
            serde_json::json!({ "textDocument": { "uri": uri }, "position": { "line": 1, "character": 2 } }),
        ),
    );
    let items = offered[0]["result"]["items"]
        .as_array()
        .or_else(|| offered[0]["result"].as_array())
        .unwrap()
        .clone();
    assert!(
        items.iter().any(|one| one["label"] == "summary"),
        "{}",
        offered[0]
    );
}

#[test]
fn a_functions_help_page_is_what_zeff_help_prints() {
    let host = Host::new("demo");
    let found: Value = serde_json::from_str(&host.help("summary")).unwrap();
    assert_eq!(found["type"], "help");
    assert_eq!(
        found["record"]["text"].as_str().unwrap(),
        read("tests/scripts/help-summary.txt")
    );
    let none: Value = serde_json::from_str(&host.help("nosuch")).unwrap();
    assert_eq!(none["record"], Value::Null);
    assert!(
        read("tests/scripts/help-nosuch.stderr").contains(none["message"].as_str().unwrap()),
        "{none}"
    );
}

/// A help page is given as the engine's record of it (open decision #388; release 0.5, step
/// 11): its kind, its parts, its notes and its text, as `zeff help <name> --format json`
/// prints them, for a page of every kind.
#[test]
fn a_help_page_is_given_as_the_engines_record_of_it() {
    let host = Host::new("demo");
    let registry = zeff_engine::registry::registry().unwrap();
    for (asked, kind) in [
        ("reg", "function"),
        ("summary", "functions"),
        ("summary of a frame", "function"),
        ("wages", "dataset"),
        ("package data", "package"),
        ("W0201", "code"),
        ("methods", "methods"),
        ("language", "language"),
    ] {
        let found: Value = serde_json::from_str(&host.help(asked)).unwrap();
        assert_eq!(found["type"], "help", "{asked}");
        assert_eq!(found["message"], "", "{asked}");
        let record = &found["record"];
        assert_eq!(record["kind"], kind, "{asked}");
        assert_eq!(record["format"], 1, "{asked}");
        assert!(record["page"].is_object(), "{asked}");
        // It is the record the engine's own command gives, whole.
        let own = zeff_engine::help::find(registry, asked)
            .unwrap()
            .json(registry, asked);
        assert_eq!(
            *record,
            serde_json::from_str::<Value>(&own).unwrap(),
            "{asked}"
        );
    }
    // A name of a later release has no page and a line to say so.
    let later: Value = serde_json::from_str(&host.help("nosuch")).unwrap();
    assert_eq!(later["record"], Value::Null);
    assert!(!later["message"].as_str().unwrap().is_empty());
}

/// A function a script defines is found for that script, as the language server's hover
/// says it; for the project alone the name is the engine's, or nobody's.
#[test]
fn a_scripts_own_function_has_a_page_for_that_script() {
    let host = Host::new("demo");
    let text = "/// Twice a number.\nfn twice(x: Float) -> Float {\n  x * 2\n}\ntwice(2)\n";
    let found: Value =
        serde_json::from_str(&host.help_in("scripts/main.zeff", text, "twice")).unwrap();
    let record = &found["record"];
    assert_eq!(record["kind"], "project", "{found}");
    let functions = record["page"]["functions"].as_array().unwrap();
    assert_eq!(functions.len(), 1);
    assert_eq!(functions[0]["name"], "twice");
    assert_eq!(functions[0]["summary"], "Twice a number.");
    assert!(
        record["text"]
            .as_str()
            .unwrap()
            .starts_with("twice: Twice a number.")
    );
    // A name the script does not define is the engine's.
    let engine: Value =
        serde_json::from_str(&host.help_in("scripts/main.zeff", text, "reg")).unwrap();
    assert_eq!(engine["record"]["kind"], "function");
    // And without the script, the script's function is nobody's.
    let alone: Value = serde_json::from_str(&host.help("twice")).unwrap();
    assert_eq!(alone["record"], Value::Null);
}

#[test]
fn a_page_of_a_frames_rows_is_written_as_the_engine_prints_the_frame() {
    let host = Host::new("demo");
    let done = run_at(&host, "let wages = dataset(wages)\nwages\n", 0);
    let printed = done["stdout"].as_str().unwrap().to_string();
    let page: Value = serde_json::from_str(&host.rows("wages", 0, 3, &Shown::default())).unwrap();
    assert_eq!(page["type"], "rows");
    // The header is the engine's first line of the frame.
    assert_eq!(
        page["header"].as_str().unwrap(),
        printed.lines().next().unwrap()
    );
    assert_eq!(page["total"], 18412);
    let variables = page["variables"].as_array().unwrap();
    assert_eq!(variables.len(), 11);
    assert!(
        variables
            .iter()
            .any(|one| one["name"] == "wage" && one["right"] == true)
    );
    // Each row's cells, in order, are the cells of the same row as the engine prints it.
    for (at, row) in page["rows"].as_array().unwrap().iter().enumerate() {
        let line = printed
            .lines()
            .find(|line| line.trim_start().starts_with(&format!("{} ", at + 1)))
            .unwrap();
        let mut rest = line.trim_start()[format!("{} ", at + 1).len()..].to_string();
        for cell in row.as_array().unwrap() {
            let cell = cell.as_str().unwrap();
            let found = rest
                .find(cell)
                .unwrap_or_else(|| panic!("{cell} not in {line}"));
            rest = rest[found + cell.len()..].to_string();
        }
    }
    // A page past the end is empty, and a frame not bound is said to be none.
    let past: Value =
        serde_json::from_str(&host.rows("wages", 18412, 50, &Shown::default())).unwrap();
    assert!(past["rows"].as_array().unwrap().is_empty());
    let none: Value = serde_json::from_str(&host.rows("nosuch", 0, 5, &Shown::default())).unwrap();
    assert_eq!(none["type"], "error");
}

/// Every row of a view of a frame, its cells as the engine prints them.
fn every_row(host: &Host, name: &str, shown: &Shown<'_>) -> (Value, Vec<Value>) {
    let page: Value = serde_json::from_str(&host.rows(name, 0, usize::MAX, shown)).unwrap();
    assert_eq!(page["type"], "rows", "{page}");
    let rows = page["rows"].as_array().unwrap().clone();
    (page, rows)
}

#[test]
fn a_sorted_view_is_what_data_sort_gives() {
    let host = Host::new("demo");
    run_at(
        &host,
        "let wages = dataset(wages)\nlet down = wages.sort(wage, desc: true)\nlet up = wages.sort(hours)\n",
        0,
    );
    for (sort, made) in [(("wage", true), "down"), (("hours", false), "up")] {
        let shown = Shown {
            sort: Some(sort),
            ..Shown::default()
        };
        let (page, viewed) = every_row(&host, "wages", &shown);
        let (_, sorted) = every_row(&host, made, &Shown::default());
        assert_eq!(page["kept"], 18412);
        assert_eq!(viewed, sorted, "the view sorted by {sort:?} is `{made}`");
    }
    // A variable not in the frame cannot sort it, and the view says so.
    let shown = Shown {
        sort: Some(("nosuch", false)),
        ..Shown::default()
    };
    let error: Value = serde_json::from_str(&host.rows("wages", 0, 5, &shown)).unwrap();
    assert_eq!(error["type"], "error");
}

#[test]
fn a_filtered_view_is_what_data_where_gives() {
    let host = Host::new("demo");
    run_at(
        &host,
        "let wages = dataset(wages)\nlet kept = wages.where(year >= 2010 && female == 1).sort(age)\nlet older = wages.where(exper > 10)\n",
        0,
    );
    let filtered: Value =
        serde_json::from_str(&host.filter("wages", "year >= 2010 && female == 1", never)).unwrap();
    assert_eq!(filtered["type"], "filter");
    assert_eq!(filtered["ok"], true, "{filtered}");
    let shown = Shown {
        sort: Some(("age", false)),
        filtered: true,
        ..Shown::default()
    };
    let (page, viewed) = every_row(&host, "wages", &shown);
    let (_, made) = every_row(&host, "kept", &Shown::default());
    assert_eq!(page["kept"].as_u64().unwrap() as usize, made.len());
    assert_eq!(filtered["rows"].as_u64().unwrap() as usize, made.len());
    assert_eq!(viewed, made);
    // The frame's own header and count stay those of the whole frame.
    assert_eq!(page["total"], 18412);
    // Not filtered, the view is the whole frame again.
    let (whole, _) = every_row(&host, "wages", &Shown::default());
    assert_eq!(whole["kept"], 18412);

    // What the engine says of the statement comes with it: the note of the rows dropped
    // where the condition was NA, and the error of a condition it cannot run.
    let noted: Value = serde_json::from_str(&host.filter("wages", "exper > 10", never)).unwrap();
    assert_eq!(noted["ok"], true);
    assert!(
        noted["said"].as_str().unwrap().starts_with("note"),
        "{noted}"
    );
    let (_, viewed) = every_row(
        &host,
        "wages",
        &Shown {
            filtered: true,
            ..Shown::default()
        },
    );
    let (_, made) = every_row(&host, "older", &Shown::default());
    assert_eq!(viewed, made);
    let refused: Value = serde_json::from_str(&host.filter("wages", "yaer > 1", never)).unwrap();
    assert_eq!(refused["ok"], false);
    assert!(
        refused["said"].as_str().unwrap().starts_with("error"),
        "{refused}"
    );
    // An empty condition keeps every row.
    let cleared: Value = serde_json::from_str(&host.filter("wages", "", never)).unwrap();
    assert_eq!(cleared["ok"], true);
}

#[test]
fn a_search_keeps_the_rows_with_a_cell_that_holds_it_and_each_header_has_its_distribution() {
    let host = Host::new("demo");
    run_at(&host, "let wages = dataset(wages)\n", 0);
    let shown = Shown {
        search: "MANU",
        ..Shown::default()
    };
    let (page, rows) = every_row(&host, "wages", &shown);
    let kept = page["kept"].as_u64().unwrap() as usize;
    assert_eq!(kept, rows.len());
    assert!(kept > 0 && kept < 18412, "{kept}");
    for row in &rows {
        assert!(
            row.as_array().unwrap().iter().any(|cell| cell
                .as_str()
                .unwrap()
                .to_lowercase()
                .contains("manu"))
        );
    }
    // A number's header has the bins of the engine's histogram, and a whole number of a few
    // values a bar for each value, by its label: their counts add to the values not missing.
    for variable in page["variables"].as_array().unwrap() {
        let bars = &variable["bars"];
        if variable["name"] == "female" {
            assert_eq!(bars["levels"], serde_json::json!(["male", "female"]));
        }
        if variable["type"] == "Float" || variable["type"] == "Int" {
            let counted: u64 = bars["counts"]
                .as_array()
                .unwrap()
                .iter()
                .map(|count| count.as_u64().unwrap())
                .sum();
            assert_eq!(
                counted + variable["missing"].as_u64().unwrap(),
                18412,
                "{variable}"
            );
            assert!(bars["levels"].is_array() || bars["width"].as_f64().unwrap() > 0.0);
        }
    }
}

#[test]
fn each_statement_copy_as_zeff_writes_gives_what_the_view_showed() {
    // The statements of tests/scripts/copy-as-zeff.json, which the interface's own tests hold
    // its builders to, each run by the engine after the frame is made.
    let cases: Value = serde_json::from_str(&read("tests/scripts/copy-as-zeff.json")).unwrap();
    for case in cases.as_array().unwrap() {
        let statement = case["statement"].as_str().unwrap();
        let host = Host::new("demo");
        match case["kind"].as_str().unwrap() {
            "view" => {
                let done = run_at(
                    &host,
                    &format!("let wages = dataset(wages)\nlet copied = {statement}\n"),
                    0,
                );
                assert_eq!(done["exit_code"], 0, "{statement}: {done}");
                let condition = case["where"].as_str().unwrap();
                let filtered: Value =
                    serde_json::from_str(&host.filter("wages", condition, never)).unwrap();
                assert_eq!(filtered["ok"], true, "{filtered}");
                let sort = case["sort"]["variable"]
                    .as_str()
                    .map(|variable| (variable, case["sort"]["desc"] == true));
                let shown = Shown {
                    sort,
                    filtered: !condition.is_empty(),
                    ..Shown::default()
                };
                let (_, viewed) = every_row(&host, "wages", &shown);
                let (_, made) = every_row(&host, "copied", &Shown::default());
                assert_eq!(viewed, made, "{statement}");
            }
            // The viewer copies a view alone: a variable is not changed from it (#203).
            other => panic!("no such case: {other}"),
        }
    }
}

#[test]
fn each_statement_the_variables_pane_asks_prints_what_zeff_run_prints() {
    // tests/scripts/properties.json: the statements the Variables pane asks of the engine for a
    // variable (a summary, the quartiles, the distinct values, each value's count and share,
    // the rows without a value, a date's ends), each with what the released `zeff run` printed
    // for it after the two lines that make the frames. The interface reads its cells out of
    // these prints, so they are held here byte for byte.
    let kept: Value = serde_json::from_str(&read("tests/scripts/properties.json")).unwrap();
    let setup = kept["setup"].as_str().unwrap();
    let cases = kept["cases"].as_array().unwrap();
    assert_eq!(cases.len(), 28);
    for case in cases {
        let statement = case["statement"].as_str().unwrap();
        let host = Host::new("demo");
        let done = run_at(&host, &format!("{setup}{statement}\n"), 0);
        assert_eq!(done["exit_code"], 0, "{statement}: {done}");
        assert_eq!(done["stdout"], case["printed"], "{statement}");
    }
}

#[test]
fn the_bindings_are_listed_as_zeff_repl_lists_them() {
    // tests/scripts/repl/vars.stdout is what the released `zeff repl` printed for `:vars`
    // after the four statements of tests/scripts/repl/console.txt.
    let typed = read("tests/scripts/repl/console.txt");
    let statements: String = typed
        .lines()
        .filter(|line| !line.starts_with(':'))
        .map(|line| format!("{line}\n"))
        .collect();
    let host = Host::new("demo");
    let listed: Value = serde_json::from_str(&host.vars("scripts/main.zeff", &statements)).unwrap();
    assert_eq!(listed["type"], "vars");
    assert_eq!(listed["printed"], read("tests/scripts/repl/vars.stdout"));
    assert_eq!(listed["said"], "");
    // A function's parameters and its own lets are not bindings a later statement sees.
    let with_function =
        format!("fn twice(x: Float) -> Float {{\n    let y = x * 2\n    y\n}}\n{statements}");
    let listed: Value =
        serde_json::from_str(&host.vars("scripts/main.zeff", &with_function)).unwrap();
    assert_eq!(listed["printed"], read("tests/scripts/repl/vars.stdout"));
    let none: Value = serde_json::from_str(&host.vars("scripts/main.zeff", "print(1)\n")).unwrap();
    assert_eq!(none["printed"], "");
    assert_eq!(
        none["said"],
        "no bindings yet: `let name = ...` makes one\n"
    );
}

#[test]
fn a_report_of_a_failure_is_what_zeff_report_bug_writes() {
    // tests/scripts/report/: the reports the released `zeff report-bug` wrote for two scripts
    // run as a project's `scripts/main.zeff`, on this machine (`aarch64 macos`).
    for (script, written) in [
        ("error.zeff", "main-Z0715-17da385d.md"),
        ("framed.zeff", "main-Z0707-d7dcbc5b.md"),
    ] {
        let host = Host::new("demo");
        let text = read(&format!("tests/scripts/report/{script}"));
        let report: Value =
            serde_json::from_str(&host.report("scripts/main.zeff", &text, "aarch64 macos"))
                .unwrap();
        assert_eq!(report["type"], "report");
        assert_eq!(report["ok"], true, "{report}");
        assert_eq!(report["kind"], "error");
        assert_eq!(report["name"], written);
        assert_eq!(
            report["text"],
            read(&format!("tests/scripts/report/{written}")),
            "{script}"
        );
        assert_eq!(report["reduced"], true);
    }
}

#[test]
fn a_report_of_an_internal_error_says_it_is_a_bug_in_zeff_and_nothing_to_report_is_said() {
    let host = Host::new("demo");
    let text = read("tests/scripts/report/framed.zeff");
    // The engine's test hook plants an internal error at the third statement.
    let report: Value =
        serde_json::from_str(&host.report_planted("scripts/main.zeff", &text, "wasm32 browser", 3))
            .unwrap();
    assert_eq!(report["kind"], "internal error", "{report}");
    assert_eq!(report["code"], "Z9001");
    assert!(report["name"].as_str().unwrap().starts_with("main-Z9001-"));
    let written = report["text"].as_str().unwrap();
    assert!(written.contains("This is a bug in Zeff, not in the script"));
    assert!(written.contains("- platform: wasm32 browser"));
    // A script that runs through has nothing to report, as the command line says.
    let none: Value =
        serde_json::from_str(&host.report("scripts/main.zeff", "print(1)\n", "wasm32 browser"))
            .unwrap();
    assert_eq!(none["ok"], false);
    assert_eq!(
        none["message"],
        "the script ran without an error: there is nothing to report"
    );
}

#[test]
fn the_reader_tests_scripts_each_run_without_an_error() {
    // docs/releases/0.2-reader-test/scripts: the ten scripts of the reader test (the testing
    // handbook, section 2.4, item 4), which the readers paste into the alpha.
    let folder = format!(
        "{}/../docs/releases/0.2-reader-test/scripts",
        env!("CARGO_MANIFEST_DIR")
    );
    let mut names: Vec<String> = std::fs::read_dir(&folder)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
        .filter(|name| name.ends_with(".zeff"))
        .collect();
    names.sort();
    assert_eq!(names.len(), 10);
    for name in names {
        let host = Host::new("reader");
        let text = std::fs::read_to_string(format!("{folder}/{name}")).unwrap();
        let done = run_at(&host, &text, 0);
        assert_eq!(done["exit_code"], 0, "{name}: {}", done["stderr"]);
        assert!(
            !done["stdout"].as_str().unwrap().is_empty(),
            "{name} printed nothing"
        );
    }
}

/// The packages of the index, each with its functions.
fn indexed() -> Vec<(String, u64, Vec<Value>)> {
    let index: Value = serde_json::from_str(&help_index()).unwrap();
    index["packages"]
        .as_array()
        .unwrap()
        .iter()
        .map(|package| {
            (
                package["name"].as_str().unwrap().to_string(),
                package["tier"].as_u64().unwrap(),
                package["functions"].as_array().unwrap().clone(),
            )
        })
        .collect()
}

/// A function of the index, by its package and name.
fn indexed_function(package: &str, name: &str) -> Value {
    indexed()
        .into_iter()
        .find(|(of, _, _)| of == package)
        .and_then(|(_, _, functions)| functions.into_iter().find(|f| f["name"] == name))
        .unwrap_or_else(|| panic!("{package}.{name} is not in the index"))
}

/// The names of one language a function of the index has, each with where it was read.
fn names_of(function: &Value, of: &str) -> Vec<(String, String, String)> {
    function["names"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|name| name["of"] == of)
        .map(|name| {
            (
                name["name"].as_str().unwrap().to_string(),
                name["shown"].as_str().unwrap().to_string(),
                name["from"].as_str().unwrap().to_string(),
            )
        })
        .collect()
}

fn name(name: &str, shown: &str, from: &str) -> (String, String, String) {
    (name.to_string(), shown.to_string(), from.to_string())
}

#[test]
fn the_index_of_the_help_lists_the_packages_shipped_in_the_tiers_order_and_the_datasets() {
    let index: Value = serde_json::from_str(&help_index()).unwrap();
    assert_eq!(index["type"], "helpIndex");
    assert_eq!(index["engine"], "0.11.0");
    let packages: Vec<(String, u64)> = indexed()
        .into_iter()
        .map(|(name, tier, _)| (name, tier))
        .collect();
    let expected = [
        ("core", 0),
        ("time", 1),
        ("text", 1),
        ("data", 1),
        ("dist", 1),
        ("results", 1),
        ("stats", 1),
        ("plot", 1),
        ("datasets", 1),
        ("publish", 1),
        ("regress", 2),
        ("glm", 2),
        ("measure", 2),
        ("identify", 3),
    ];
    assert_eq!(
        packages,
        expected.map(|(name, tier)| (name.to_string(), tier))
    );
    // The datasets, each with the one line its page begins with.
    let datasets = index["datasets"].as_array().unwrap();
    let names: Vec<&str> = datasets
        .iter()
        .map(|d| d["name"].as_str().unwrap())
        .collect();
    assert_eq!(names, ["engagement", "firms", "sleep", "staff", "wages"]);
    let host = Host::new("demo");
    for dataset in datasets {
        let name = dataset["name"].as_str().unwrap();
        let summary = dataset["summary"].as_str().unwrap();
        assert!(!dataset["title"].as_str().unwrap().is_empty(), "{name}");
        let found: Value = serde_json::from_str(&host.help(name)).unwrap();
        let page = found["record"]["text"].as_str().unwrap();
        assert!(
            page.lines().next().unwrap().contains(summary),
            "{name}: {summary}"
        );
    }
}

#[test]
fn each_package_s_functions_are_those_zeff_help_prints_for_it_in_its_order() {
    // What the released `zeff help package <package>` of 0.10.0 printed
    // (`tests/scripts/packages/`), for every package the engine ships. (Until 0.10.0 the list
    // of a package that has a function of its own name, `text`, `plot`, `datasets` and `glm`,
    // was printed nowhere: `zeff help <package>` prints that function's page.)
    let shipped: Vec<String> = indexed().into_iter().map(|(name, _, _)| name).collect();
    assert_eq!(shipped.len(), 14);
    for package in &shipped {
        let printed = read(&format!("tests/scripts/packages/{package}.txt"));
        let mut lines = printed.lines();
        let head = lines.next().unwrap();
        assert!(head.starts_with(&format!("{package}: tier ")), "{head}");
        let listed: Vec<(String, String)> = lines
            .filter(|line| line.starts_with("  "))
            .map(|line| {
                let (name, summary) = line.trim().split_once(' ').unwrap();
                (name.to_string(), summary.trim().to_string())
            })
            .collect();
        // The count the page gives is the count of its lines.
        let count: usize = head
            .split(", ")
            .nth(1)
            .and_then(|words| words.split(' ').next())
            .and_then(|count| count.parse().ok())
            .unwrap();
        assert_eq!(listed.len(), count, "{package}");
        let (_, tier, functions) = indexed()
            .into_iter()
            .find(|(name, _, _)| name == package)
            .unwrap();
        assert!(head.contains(&format!("tier {tier}, ")), "{head}");
        let ours: Vec<(String, String)> = functions
            .iter()
            .map(|f| {
                (
                    f["name"].as_str().unwrap().to_string(),
                    f["summary"].as_str().unwrap().to_string(),
                )
            })
            .collect();
        assert_eq!(ours, listed, "{package}");
    }
}

#[test]
fn the_index_holds_every_function_this_engine_runs_and_none_of_a_later_release() {
    let registry = zeff_engine::registry::registry().unwrap();
    let catalogue = registry.catalogue();
    let host = Host::new("demo");
    let mut ours: Vec<(String, String)> = Vec::new();
    let mut apart: Vec<(String, String, String)> = Vec::new();
    for (package, _, functions) in indexed() {
        assert!(!functions.is_empty(), "{package}");
        for function in functions {
            let name = function["name"].as_str().unwrap().to_string();
            // The catalogue has it as implemented, and it opens a page.
            let row = catalogue
                .find(&package, &name)
                .unwrap_or_else(|| panic!("{package}.{name} is not in the catalogue"));
            assert_eq!(row.status, "implemented", "{package}.{name}");
            assert!(!function["summary"].as_str().unwrap().is_empty(), "{name}");
            let found: Value = serde_json::from_str(&host.help(&name)).unwrap();
            assert!(
                found["record"]["text"].is_string(),
                "{package}.{name} has no page"
            );
            // A name is listed once for each function it names (open decision #215): two of
            // a package differ in the type of the value they are called on.
            let on = function["first"]["type"].as_str().unwrap_or("").to_string();
            assert!(
                !apart.contains(&(package.clone(), name.clone(), on.clone())),
                "{package}.{name} of {on} is listed twice"
            );
            // Its usage is a call of it; a constant's is its bare name, and a block's what
            // the catalogue writes for it, as their pages write them from Zeff 0.10.0.
            let usage = function["usage"].as_str().unwrap();
            let written = match row.kind.as_str() {
                "constant" => usage == name,
                "block" => usage.starts_with(&format!("{name} {{")),
                _ => usage.contains(&format!("{name}(")),
            };
            assert!(written, "{package}.{name}: {usage}");
            let page = found["record"]["text"].as_str().unwrap();
            if !page.starts_with(&format!("{name} is ")) {
                // And it is the usage its page gives, where the page fits it on one line.
                let first = page
                    .split("\nUSAGE\n")
                    .nth(1)
                    .and_then(|rest| rest.lines().next())
                    .unwrap_or("")
                    .trim();
                assert!(
                    usage.starts_with(first.trim_end_matches(',')),
                    "{package}.{name}: `{usage}` is not the page's `{first}`"
                );
            }
            apart.push((package.clone(), name.clone(), on));
            ours.push((package.clone(), name));
        }
    }
    // Every registered function is there: 286, of 282 names by package (Zeff 0.11.0 adds
    // `version`, `help`, `suggest_kinds` and `with_outcome`).
    assert_eq!(apart.len(), 286);
    assert_eq!(
        apart.len(),
        zeff_engine::registry::registry().unwrap().functions().len()
    );
    ours.sort();
    ours.dedup();
    assert_eq!(ours.len(), 282);
    // Every function the catalogue has as implemented is there, once.
    let mut theirs: Vec<(String, String)> = catalogue
        .rows()
        .iter()
        .filter(|row| row.status == "implemented")
        .map(|row| (row.package.clone(), row.name.clone()))
        .collect();
    theirs.sort();
    theirs.dedup();
    ours.sort();
    assert_eq!(ours, theirs);
    // Functions of the roadmap, which the catalogue lists, are not: two of 1.1 and two of 1.2.
    for later in ["external", "fetch", "het_test", "arima"] {
        assert!(
            catalogue
                .rows()
                .iter()
                .any(|row| row.name == later && row.status != "implemented"),
            "{later} is not a function of a later release in the catalogue"
        );
        assert!(ours.iter().all(|(_, name)| name != later), "{later}");
    }
}

#[test]
fn a_name_with_two_functions_is_listed_twice_each_with_what_it_is_called_on() {
    // Open decision #215: the Help place gives each a page of its own, told apart by the type
    // of the value it is called on, and by its usage.
    let of = |package: &str, name: &str| -> Vec<(String, String, bool, String)> {
        let (_, _, functions) = indexed()
            .into_iter()
            .find(|(one, _, _)| one == package)
            .unwrap();
        functions
            .iter()
            .filter(|f| f["name"] == name)
            .map(|f| {
                (
                    f["first"]["name"].as_str().unwrap_or("").to_string(),
                    f["first"]["type"].as_str().unwrap_or("").to_string(),
                    f["method"].as_bool().unwrap(),
                    f["usage"].as_str().unwrap().to_string(),
                )
            })
            .collect()
    };
    let histogram = of("plot", "histogram");
    assert_eq!(histogram.len(), 2);
    assert_eq!(
        (
            histogram[0].0.as_str(),
            histogram[0].1.as_str(),
            histogram[0].2
        ),
        ("p", "Plot", true)
    );
    assert!(
        histogram[0].3.starts_with("p.histogram("),
        "{}",
        histogram[0].3
    );
    assert_eq!(
        (
            histogram[1].0.as_str(),
            histogram[1].1.as_str(),
            histogram[1].2
        ),
        ("data", "Frame", true)
    );
    assert!(
        histogram[1].3.starts_with("data.histogram(var"),
        "{}",
        histogram[1].3
    );
    // A function written before its values: its first parameter, and no receiver.
    let min = of("core", "min");
    assert_eq!(min.len(), 1);
    assert_eq!(
        (min[0].0.as_str(), min[0].2, min[0].3.as_str()),
        ("a", false, "min(a, b, ...)")
    );
    assert_eq!(of("data", "min")[0].1, "Frame");
    // The usage is the line the page gives under Usage, where it fits on one line.
    let host = Host::new("demo");
    let found: Value = serde_json::from_str(&host.help("append")).unwrap();
    let page = found["record"]["text"].as_str().unwrap();
    for (package, on) in [("core", "List"), ("data", "Frame")] {
        let one = &of(package, "append")[0];
        assert_eq!(one.1, on);
        assert!(page.contains(&format!("    {}\n", one.3)), "{}", one.3);
    }
    // The engine's own words for what each is called on (Zeff 0.10.0): the bare name prints a
    // chooser of the two, and the name with the words prints one function's page, under a
    // title that says which. tests/scripts/: what the released `zeff help summary`, `zeff help
    // summary of a frame` and `zeff help summary of a result` print.
    let print = |asked: &str| -> String {
        let found: Value = serde_json::from_str(&host.help(asked)).unwrap();
        found["record"]["text"]
            .as_str()
            .unwrap_or_else(|| panic!("`{asked}` has no page: {found}"))
            .to_string()
    };
    assert_eq!(print("summary"), read("tests/scripts/help-summary.txt"));
    for (package, words, kept) in [
        ("data", "of a frame", "help-summary-of-a-frame.txt"),
        ("results", "of a result", "help-summary-of-a-result.txt"),
    ] {
        assert_eq!(indexed_function(package, "summary")["called"], words);
        assert_eq!(
            print(&format!("summary {words}")),
            read(&format!("tests/scripts/{kept}"))
        );
    }
    assert_eq!(indexed_function("core", "min")["called"], "of values");
    assert_eq!(
        indexed_function("identify", "plot")["called"],
        "of a causal graph"
    );
    // Every function has the words; those of one name differ; and each function of a name
    // with several has its page under them, which begins with its name, the words and what
    // the index says it does.
    let mut by_name: std::collections::BTreeMap<String, Vec<(String, String)>> =
        std::collections::BTreeMap::new();
    for (_, _, functions) in indexed() {
        for function in functions {
            let called = function["called"].as_str().unwrap().to_string();
            assert!(called.starts_with("of "), "{function}");
            by_name
                .entry(function["name"].as_str().unwrap().to_string())
                .or_default()
                .push((called, function["summary"].as_str().unwrap().to_string()));
        }
    }
    let several: Vec<(&String, &Vec<(String, String)>)> = by_name
        .iter()
        .filter(|(_, forms)| forms.len() > 1)
        .collect();
    assert_eq!(
        several
            .iter()
            .map(|(name, _)| name.as_str())
            .collect::<Vec<_>>(),
        [
            "append",
            "boxplot",
            "density",
            "histogram",
            "max",
            "min",
            "plot",
            "quantile",
            "summary"
        ]
    );
    for (name, forms) in several {
        let mut words: Vec<&str> = forms.iter().map(|(called, _)| called.as_str()).collect();
        words.sort();
        words.dedup();
        assert_eq!(words.len(), forms.len(), "{name}: {forms:?}");
        assert!(
            print(name).starts_with(&format!("{name} is ")),
            "{name} prints no chooser"
        );
        for (called, summary) in forms {
            let page = print(&format!("{name} {called}"));
            assert!(
                page.starts_with(&format!("{name} {called}: {summary}  ")),
                "{name} {called}: {}",
                page.lines().next().unwrap_or("")
            );
        }
    }
    // A function that takes no value has none.
    let (_, _, core) = indexed()
        .into_iter()
        .find(|(one, _, _)| one == "core")
        .unwrap();
    assert!(core.iter().any(|f| f["first"].is_null()));
}

#[test]
fn a_function_s_r_and_stata_names_come_from_its_page_and_from_the_catalogue() {
    // A page with the table, from Zeff 0.9.0 (the pages of `stats` in the fuller form): the
    // names are the page's own.
    let t_test = indexed_function("stats", "t_test");
    assert_eq!(names_of(&t_test, "R"), [name("t.test", "t.test()", "page")]);
    // Of Stata, the command and what its table writes with brackets, which the index reads as
    // it reads a function called (`vce()` on the page of `ivreg`, since 0.2.3): generous by
    // its rule, so that a reader who types `by` or `level` is led here too.
    assert_eq!(
        names_of(&t_test, "Stata"),
        [
            name("ttest", "ttest", "page"),
            name("by", "by()", "page"),
            name("level", "level()", "page")
        ]
    );
    // The pages of `regress` have the table from Zeff 0.10.0 (until then every name of `reg`
    // was the catalogue's): the page's names first, in its order, then the catalogue's it
    // did not give. From Zeff 0.11.0 the page of `reg` gives `reghdfe` too, so every name of
    // it is the page's; a name the catalogue alone gives is held on `error` below.
    let reg = indexed_function("regress", "reg");
    assert_eq!(
        names_of(&reg, "R"),
        [
            name("lm", "lm()", "page"),
            name("vcovHC", "sandwich::vcovHC()", "page"),
            name("feols", "fixest::feols()", "page")
        ]
    );
    assert_eq!(
        names_of(&reg, "Stata"),
        [
            name("regress", "regress", "page"),
            name("vce", "vce()", "page"),
            name("reghdfe", "reghdfe", "page"),
            name("absorb", "absorb()", "page"),
            name("areg", "areg", "page")
        ]
    );
    // No page of this engine is without the table: a function that has a name in R or in
    // Stata has one from its own page.
    for (package, _, functions) in indexed() {
        for function in functions {
            let names = function["names"].as_array().unwrap();
            assert!(
                names.is_empty() || names.iter().any(|name| name["from"] == "page"),
                "{package}.{}: {names:?}",
                function["name"]
            );
        }
    }
    // A page with the table: its names first, then the catalogue's it did not give.
    let error = indexed_function("core", "error");
    assert_eq!(names_of(&error, "R"), [name("stop", "stop()", "page")]);
    assert_eq!(
        names_of(&error, "Stata"),
        [
            name("display", "display", "page"),
            name("exit", "exit", "page"),
            name("error", "error", "catalogue")
        ]
    );
    let max = indexed_function("core", "max");
    assert_eq!(
        names_of(&max, "R"),
        [name("pmax", "pmax()", "page"), name("max", "max()", "page")]
    );
    // A function with no equivalent has no name, and is listed all the same.
    let h0 = indexed_function("results", "h0");
    assert_eq!(h0["names"].as_array().unwrap().len(), 0);
    // A name with two homes is listed in each.
    assert_eq!(indexed_function("data", "summary")["name"], "summary");
    assert_eq!(indexed_function("results", "summary")["name"], "summary");
}

#[test]
fn a_project_that_names_another_engine_is_refused_in_the_command_lines_words() {
    // tests/scripts/pin/: the manifest `zeff new demo` of 0.8.0 wrote, and what the released
    // `zeff run` and `zeff check` of 0.10.0 say of a project that holds it, with exit code 4.
    let said = read("tests/scripts/pin/another-engine.stderr");
    let host = Host::new("demo");
    assert!(host.add_file("zeff.toml", read("tests/scripts/pin/zeff.toml").as_bytes()));
    // A run: nothing runs, and the refusal is the whole of what is told and said. It is told
    // as the engine tells what it says before a first statement.
    let (told, done) = run(&host, "print(1 + 1)\n");
    assert_eq!(told.len(), 1, "{told:?}");
    let event: Value = serde_json::from_str(&told[0]).unwrap();
    assert_eq!(event["type"], "output");
    assert_eq!(event["stdout"], "");
    assert_eq!(event["stderr"], said);
    let done: Value = serde_json::from_str(&done).unwrap();
    assert_eq!(done["exit_code"], 4);
    assert_eq!(done["stdout"], "");
    assert_eq!(done["stderr"], said);
    assert_eq!(done["statements"].as_array().unwrap().len(), 0);
    assert_eq!(done["frames"].as_array().unwrap().len(), 0);
    // A check, in the same words.
    let checked: Value =
        serde_json::from_str(&host.check("scripts/main.zeff", "print(1 + 1)\n")).unwrap();
    assert_eq!(checked["exit_code"], 4);
    assert_eq!(checked["said"], said);
    assert_eq!(checked["found"], said);
    // The bindings and a report are not made either: each would run the script.
    let listed: Value =
        serde_json::from_str(&host.vars("scripts/main.zeff", "let a = 1\n")).unwrap();
    assert_eq!(listed["printed"], "");
    assert_eq!(listed["said"], said);
    let report: Value = serde_json::from_str(&host.report(
        "scripts/main.zeff",
        "error(\"stop\")\n",
        "aarch64 macos",
    ))
    .unwrap();
    assert_eq!(report["ok"], false);
    assert_eq!(
        report["message"],
        "error[Z0710]: this project needs Zeff 0.8.0, but this is Zeff 0.11.0"
    );
    // The same project moved to this engine, by the one line of its manifest, runs.
    let moved = read("tests/scripts/pin/zeff.toml").replace("0.8.0", engine_version());
    assert!(host.add_file("zeff.toml", moved.as_bytes()));
    let (_, done) = run(&host, "print(1 + 1)\n");
    let done: Value = serde_json::from_str(&done).unwrap();
    assert_eq!(done["exit_code"], 0);
    assert_eq!(done["stdout"], "2\n");
}

#[test]
fn a_run_s_prints_are_made_again_at_another_width_without_a_new_run() {
    // Open decision #175, C6. tests/scripts/widths/: what the released `zeff run --width`
    // printed for the example at 40 and at 80 characters.
    let text = read("tests/scripts/example/scripts/main.zeff");
    let host = Host::new("scratch");
    let told: RefCell<Vec<String>> = RefCell::default();
    let done: Value = serde_json::from_str(&host.run(
        "scripts/main.zeff",
        &text,
        &Asked::default(),
        never,
        &|json| told.borrow_mut().push(json.to_string()),
    ))
    .unwrap();
    let events = told.borrow().len();
    let at = |width: usize| -> Value {
        serde_json::from_str(&host.printed_at("scripts/main.zeff", &text, width)).unwrap()
    };
    for width in [40, 80] {
        let printed = at(width);
        assert_eq!(printed["type"], "printed");
        assert_eq!(printed["width"], width);
        let each = printed["statements"].as_array().unwrap();
        // One for each statement that ran, on its line, in order.
        let lines: Vec<u64> = each
            .iter()
            .map(|one| one["line"].as_u64().unwrap())
            .collect();
        assert_eq!(lines, [4, 5, 8, 12, 13, 16, 17, 20, 21]);
        // Put together, they are what `zeff run --width` prints, character for character.
        let joined: String = each
            .iter()
            .map(|one| one["stdout"].as_str().unwrap().to_string())
            .collect();
        assert_eq!(
            joined,
            read(&format!("tests/scripts/widths/example-{width}.stdout")),
            "at {width}"
        );
    }
    // At the width of the run they are what the run printed.
    let own: String = at(118)["statements"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| one["stdout"].as_str().unwrap().to_string())
        .collect();
    assert_eq!(own, done["stdout"].as_str().unwrap());
    // Nothing was run for any of them: no event was told after the run's own.
    assert_eq!(told.borrow().len(), events);
    // The same script with lines after it, as the interface runs it to draw its figures: the
    // prints of its statements are given for the script itself.
    let with_more = format!("{text}print(\"a line the interface added\")\n");
    run_at(&host, &with_more, 0);
    let joined: String = at(80)["statements"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|one| one["line"].as_u64().unwrap() <= 21)
        .map(|one| one["stdout"].as_str().unwrap().to_string())
        .collect();
    assert_eq!(joined, read("tests/scripts/widths/example-80.stdout"));
    // Another text than the one last run: nothing is given, and the interface runs it again.
    let other: Value =
        serde_json::from_str(&host.printed_at("scripts/main.zeff", "print(1)\n", 80)).unwrap();
    assert_eq!(other["statements"], Value::Null);
    let elsewhere: Value =
        serde_json::from_str(&host.printed_at("scripts/other.zeff", &text, 80)).unwrap();
    assert_eq!(elsewhere["statements"], Value::Null);
    // A run of some statements alone ran a text of its own, with the others blanked.
    let part: Value = serde_json::from_str(&host.run(
        "scripts/main.zeff",
        &text,
        &Asked {
            only: Some(&[4, 5]),
            ..Asked::default()
        },
        never,
        &|_| {},
    ))
    .unwrap();
    assert_eq!(part["exit_code"], 0);
    assert_eq!(at(80)["statements"], Value::Null);
    // No print is narrower than 40 characters.
    let narrow = at(39);
    assert_eq!(narrow["type"], "error");
    assert_eq!(
        narrow["message"],
        "a print is at least 40 characters wide, and 39 was asked for"
    );
    // A project in which nothing has run holds no print.
    let fresh = Host::new("scratch");
    let none: Value =
        serde_json::from_str(&fresh.printed_at("scripts/main.zeff", &text, 80)).unwrap();
    assert_eq!(none["statements"], Value::Null);
}

#[test]
fn the_sections_of_a_script_are_the_engines_reading_of_its_headings() {
    // Open decision #178, from Zeff 0.9.0. The cases are those the interface's own reader of
    // comments was held to until release 0.3 (`src/editor/sections.test.ts`), and the engine
    // answers each as that reader did, but for one, said below.
    use zemp_worker::{Sectioned, sections};
    let of = |text: &str| sections("scripts/main.zeff", text);
    let section = |line: u32, level: u8, title: &str, end: u32| Sectioned {
        line,
        end,
        level,
        title: title.to_string(),
    };
    let script = [
        "// Returns to schooling.",
        "",
        "// # Sample",
        "let wages = dataset(wages)",
        "    .where(year >= 2012)",
        "",
        "// # Models",
        "// ## Pooled",
        "let m1 = wages.reg(lwage ~ educ)",
        "// ## Fixed effects",
        "let m3 = wages.reg(lwage ~ educ, fe: year)",
        "",
        "// # Figure",
        "let shape = wages.plot(x: lwage).histogram()",
        "",
    ]
    .join("\n");
    assert_eq!(
        of(&script),
        [
            section(3, 1, "Sample", 6),
            section(7, 1, "Models", 12),
            section(8, 2, "Pooled", 9),
            section(10, 2, "Fixed effects", 12),
            section(13, 1, "Figure", 14),
        ]
    );
    // None in a script without headings, and none in an empty one.
    assert_eq!(of("// a comment\nprint(1)\n"), []);
    assert_eq!(of(""), []);
    // Whatever the spaces round its marks, and the title as written.
    assert_eq!(
        of("//# Data\n//  ##   Cleaning the wages  \n"),
        [
            section(1, 1, "Data", 2),
            section(2, 2, "Cleaning the wages", 2)
        ]
    );
    assert_eq!(
        of("// # Models: pooled, then fixed effects (#2)\n"),
        [section(1, 1, "Models: pooled, then fixed effects (#2)", 1)]
    );
    // What is not a heading: no title, no space after the mark, three marks, a comment after
    // code, no comment at all, a line of help text, the mark at the end.
    for line in [
        "// #",
        "// #Data",
        "// ### Deeper",
        "print(1) // # After code",
        "# Data",
        "/// # Data",
        "// Data #",
    ] {
        assert_eq!(of(&format!("{line}\nprint(1)\n")), [], "{line}");
    }
    // A heading-like line inside a statement that runs over several lines is a comment.
    assert_eq!(
        of(
            "// # Real\nlet fit = wages.reg(lwage ~ educ,\n// # Not a section\n    se: robust)\nprint(fit)"
        ),
        [section(1, 1, "Real", 5)]
    );
    // A subsection ends at the next heading of any level, and a section at the next section.
    assert_eq!(
        of("// ## Loose\nprint(1)\n// # A\n// ## B\nprint(2)\n// ## C\nprint(3)"),
        [
            section(1, 2, "Loose", 2),
            section(3, 1, "A", 7),
            section(4, 2, "B", 5),
            section(6, 2, "C", 7),
        ]
    );
    // The one case the reader answered otherwise: a heading set in from the margin, between
    // two statements. The reader passed it over, taking any indent for the inside of a block;
    // the engine knows where a statement begins and ends, and it stands between two.
    assert_eq!(
        of("  // # Indented\nprint(1)\n"),
        [section(1, 1, "Indented", 2)]
    );
    // And as a line of JSON, with the statements of the same text.
    let both: Value =
        serde_json::from_str(&statements_json("scripts/main.zeff", "// # A\nprint(1)\n")).unwrap();
    assert_eq!(both["type"], "statements");
    assert_eq!(both["statements"].as_array().unwrap().len(), 1);
    assert_eq!(
        both["sections"],
        serde_json::json!([{"line": 1, "end": 2, "level": 1, "title": "A"}])
    );
}

#[test]
fn a_run_s_plots_are_laid_out_at_a_size_without_a_new_run_as_export_writes_them() {
    // Open decision #197. tests/scripts/figures/: the two figures the released `zeff run`
    // wrote for the example with `export("…", size: [150.02, 93.13])` added for its two plots.
    let text = read("tests/scripts/example/scripts/main.zeff");
    let host = Host::new("scratch");
    let told: RefCell<Vec<String>> = RefCell::default();
    let done: Value = serde_json::from_str(&host.run(
        "scripts/main.zeff",
        &text,
        &Asked::default(),
        never,
        &|json| told.borrow_mut().push(json.to_string()),
    ))
    .unwrap();
    let events = told.borrow().len();
    // The outcome lists the plots the statements made: the two bound with `let`, and the two
    // statements that are those names alone, each with its line, its name, its theme and its
    // kind, which is the marks its layers are drawn with (a histogram is drawn with bars; the
    // word of its print, `histogram`, is the layer's, and is what the interface shows). The
    // script gives none of them a theme (`themed`, from Zeff 0.10.0): each is listed with
    // `journal`, the theme `export` writes it in.
    assert_eq!(
        done["plots"],
        serde_json::json!([
            {"line": 16, "name": "schooling", "kind": "ribbon, points, lines", "theme": "journal", "themed": false},
            {"line": 17, "name": null, "kind": "ribbon, points, lines", "theme": "journal", "themed": false},
            {"line": 20, "name": "shape", "kind": "bars", "theme": "journal", "themed": false},
            {"line": 21, "name": null, "kind": "bars", "theme": "journal", "themed": false},
        ])
    );
    let at = |line: u32, width: f64, height: f64| -> Value {
        serde_json::from_str(&host.plot_svg("scripts/main.zeff", &text, line, width, height))
            .unwrap()
    };
    // At the size `export` was given, the figure is the file `export` wrote, byte for byte:
    // from the `let`, and from the statement that is the name alone.
    for (line, kept) in [(16, 1), (17, 1), (20, 2), (21, 2)] {
        let plot = at(line, 150.02, 93.13);
        assert_eq!(plot["type"], "plot");
        assert_eq!(plot["held"], true);
        assert_eq!(plot["line"], line);
        assert_eq!(
            plot["svg"].as_str().unwrap(),
            read(&format!("tests/scripts/figures/example-figure-{kept}.svg")),
            "line {line}"
        );
    }
    // Another size is another figure; nothing was run for any of them.
    assert_ne!(at(16, 89.0, 66.0)["svg"], at(16, 150.02, 93.13)["svg"]);
    assert_eq!(told.borrow().len(), events);
    // A page too small for the plot's labels: the engine's own words, and that the size is
    // at fault.
    let small = at(16, 8.0, 6.0);
    assert_eq!(small["held"], true);
    assert_eq!(small["svg"], Value::Null);
    assert_eq!(small["of_size"], true);
    assert!(!small["message"].as_str().unwrap().is_empty());
    // A statement that made no plot, another text, and a project in which nothing ran: not
    // held; and which of them it is, since only where the run was of another text would a
    // run of this one bring the plot.
    assert_eq!(at(16, 150.02, 93.13)["ran"], true);
    assert_eq!(at(4, 150.02, 93.13)["held"], false);
    assert_eq!(at(4, 150.02, 93.13)["ran"], true);
    let other: Value =
        serde_json::from_str(&host.plot_svg("scripts/main.zeff", "print(1)\n", 16, 150.02, 93.13))
            .unwrap();
    assert_eq!(other["held"], false);
    assert_eq!(other["ran"], false);
    let fresh: Value = serde_json::from_str(&Host::new("scratch").plot_svg(
        "scripts/main.zeff",
        &text,
        16,
        150.02,
        93.13,
    ))
    .unwrap();
    assert_eq!(fresh["held"], false);
    assert_eq!(fresh["ran"], false);
}

#[test]
fn a_run_s_plots_say_which_have_a_theme_of_their_script_s_and_a_causal_graph_drawn_is_one() {
    // Zeff 0.10.0 (open decision #349, point 4): the list of a run's plots says whether the
    // script gives each a theme, and the dark form of a theme where it gives that; a plot it
    // gives none is one an application may draw in a theme of its own choosing. A causal
    // graph drawn (`g.plot()`) is a plot with no marks, listed as a `diagram`.
    let text = "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n\
                let plain = pay.scatter(educ, wage)\n\
                let spare = pay.scatter(educ, wage).theme(minimal)\n\
                let said = pay.scatter(educ, wage).theme(journal)\n\
                let lit = pay.scatter(educ, wage).theme(screen)\n\
                let dark = pay.scatter(educ, wage).theme(screen, mode: dark)\n\
                let g = dag { educ -> wage }\n\
                let drawn = g.plot(exposure: educ, outcome: wage)\n";
    let host = Host::new("demo");
    let done: Value = serde_json::from_str(&run(&host, text).1).unwrap();
    assert_eq!(done["exit_code"], 0, "{done}");
    assert_eq!(
        done["plots"],
        serde_json::json!([
            {"line": 2, "name": "plain", "kind": "points", "theme": "journal", "themed": false},
            {"line": 3, "name": "spare", "kind": "points", "theme": "minimal", "themed": true},
            // The default theme, asked for by its name, is the script's all the same.
            {"line": 4, "name": "said", "kind": "points", "theme": "journal", "themed": true},
            {"line": 5, "name": "lit", "kind": "points", "theme": "screen", "themed": true},
            {"line": 6, "name": "dark", "kind": "points", "theme": "screen", "mode": "dark", "themed": true},
            {"line": 8, "name": "drawn", "kind": "diagram", "theme": "journal", "themed": false},
        ])
    );
    // Each is laid out in the theme, and the form of it, that its script gave it: the host
    // asks the engine for no other (`svg_at` with neither a theme nor a form). The dark form
    // has a ground that the light one has not, and the diagram is a figure like any other.
    let at = |line: u32| -> String {
        let plot: Value =
            serde_json::from_str(&host.plot_svg("scripts/main.zeff", text, line, 120.0, 80.0))
                .unwrap();
        assert_eq!(plot["held"], true, "line {line}: {plot}");
        plot["svg"]
            .as_str()
            .unwrap_or_else(|| panic!("line {line} has no figure: {plot}"))
            .to_string()
    };
    let figures: Vec<String> = [2, 3, 4, 5, 6, 8].into_iter().map(at).collect();
    for figure in &figures {
        assert!(
            figure.starts_with("<svg") || figure.starts_with("<?xml"),
            "{figure:.80}"
        );
    }
    // The default asked for by name is the default: the same figure as with no theme.
    assert_eq!(figures[0], figures[2]);
    // Every other theme, and the dark form of `screen`, is a figure of its own.
    for (one, other) in [(0, 1), (0, 3), (3, 4), (1, 3)] {
        assert_ne!(figures[one], figures[other], "{one} and {other}");
    }
    assert!(figures[5].contains("educ") && figures[5].contains("wage"));
}

#[test]
fn a_plot_its_script_gives_no_theme_is_shown_in_screen_in_the_form_asked_with_nothing_run() {
    // Open decision #349, point 4 (Zemp Lite 0.4, step 5): the viewer shows every plot whose
    // script names no theme in the theme `screen`, light or dark as the app is, and a plot
    // whose script names a theme in that theme; turning from light to dark is asking again,
    // with nothing run.
    let text = "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n\
                let plain = pay.scatter(educ, wage)\n\
                let spare = pay.scatter(educ, wage).theme(minimal)\n\
                let said = pay.scatter(educ, wage).theme(journal)\n\
                let lit = pay.scatter(educ, wage).theme(screen)\n\
                let dark = pay.scatter(educ, wage).theme(screen, mode: dark)\n\
                let g = dag { educ -> wage }\n\
                let drawn = g.plot(exposure: educ, outcome: wage)\n";
    let host = Host::new("demo");
    let done: Value = serde_json::from_str(&run(&host, text).1).unwrap();
    assert_eq!(done["exit_code"], 0, "{done}");
    let at = |line: u32, screen: Option<&str>| -> Value {
        let plot: Value = serde_json::from_str(&host.plot_shown(
            "scripts/main.zeff",
            text,
            line,
            120.0,
            80.0,
            screen,
        ))
        .unwrap();
        assert_eq!(plot["held"], true, "line {line}: {plot}");
        plot
    };
    let ground = |plot: &Value| -> String {
        let svg = plot["svg"].as_str().unwrap();
        let from = svg.find("<g id=\"background\">").expect("a ground");
        let fill = svg[from..].find("fill=\"").unwrap() + from + 6;
        svg[fill..fill + 7].to_string()
    };
    // A plot with no theme of its script's (line 2), and a causal graph drawn (line 8): in
    // `screen`, in the form asked for, on the ground of that form.
    for line in [2, 8] {
        let light = at(line, Some("light"));
        assert_eq!(light["theme"], "screen", "line {line}");
        assert_eq!(light["dark"], false);
        assert_eq!(light["themed"], false);
        assert_eq!(ground(&light), "#FFFFFF");
        let dark = at(line, Some("dark"));
        assert_eq!(dark["theme"], "screen");
        assert_eq!(dark["dark"], true);
        assert_eq!(dark["themed"], false);
        assert_eq!(ground(&dark), "#15171D");
        assert_ne!(light["svg"], dark["svg"]);
        // With no form asked for it is in its own theme, `journal`, as `export` writes it.
        let own = at(line, None);
        assert_eq!(own["theme"], "journal");
        assert_eq!(own["dark"], false);
        assert_ne!(own["svg"], light["svg"]);
        assert_eq!(
            own["svg"],
            serde_json::from_str::<Value>(&host.plot_svg(
                "scripts/main.zeff",
                text,
                line,
                120.0,
                80.0
            ))
            .unwrap()["svg"]
        );
    }
    // The plot the script gives `screen` (line 5) is the figure the viewer draws of the plot
    // it gives no theme, in light; and the one it gives the dark form (line 6), in dark.
    assert_eq!(at(2, Some("light"))["svg"], at(5, None)["svg"]);
    assert_eq!(at(2, Some("dark"))["svg"], at(6, None)["svg"]);
    // A plot whose script names a theme is shown in it whatever form the app is in: `minimal`
    // and `journal` on white, `screen` in the form its script gave.
    for (line, theme, dark) in [
        (3, "minimal", false),
        (4, "journal", false),
        (5, "screen", false),
        (6, "screen", true),
    ] {
        let own = at(line, None);
        for form in ["light", "dark"] {
            let shown = at(line, Some(form));
            assert_eq!(shown["theme"], theme, "line {line} in {form}");
            assert_eq!(shown["dark"], dark, "line {line} in {form}");
            assert_eq!(shown["themed"], true);
            assert_eq!(shown["svg"], own["svg"], "line {line} in {form}");
        }
        assert_eq!(ground(&own), if dark { "#15171D" } else { "#FFFFFF" });
    }
    // A word that is no form is refused, and a size too small says so with the theme.
    let refused: Value = serde_json::from_str(&host.plot_shown(
        "scripts/main.zeff",
        text,
        2,
        120.0,
        80.0,
        Some("auto"),
    ))
    .unwrap();
    assert_eq!(refused["type"], "error");
    assert!(refused["message"].as_str().unwrap().contains("`auto`"));
    let small = at(2, Some("dark"));
    assert!(small["svg"].is_string());
    let tiny: Value = serde_json::from_str(&host.plot_shown(
        "scripts/main.zeff",
        text,
        2,
        8.0,
        6.0,
        Some("dark"),
    ))
    .unwrap();
    assert_eq!(tiny["svg"], Value::Null);
    assert_eq!(tiny["of_size"], true);
    assert_eq!(tiny["theme"], "screen");
    assert_eq!(tiny["dark"], true);
}

/// A run of a script of the project by its path, its outcome read as JSON.
fn run_of(host: &Host, script: &str, text: &str, aside: bool) -> Value {
    let asked = Asked {
        aside,
        ..Asked::default()
    };
    serde_json::from_str(&host.run(script, text, &asked, never, &|_| {})).unwrap()
}

/// The plot of a statement of a script, as the viewer asks for it.
fn shown(host: &Host, script: &str, text: &str, line: u32) -> Value {
    serde_json::from_str(&host.plot_shown(script, text, line, 120.0, 80.0, Some("light"))).unwrap()
}

#[test]
fn the_plots_of_every_script_s_latest_run_are_kept_each_replaced_by_its_own_script_s_run_alone() {
    // Open decision #298, point 1 (Zemp Lite 0.4, step 6): the plots of each script's latest
    // run are there to be laid out, not those of the last run alone.
    let first = "let d = frame(x = [1.0, 2, 3], y = [2.0, 4, 7])\nlet p = d.scatter(x, y)\n";
    let second = "let e = frame(u = [1.0, 2, 3, 4], v = [1.0, 0, 1, 0])\n\
                  let q = e.scatter(u, v)\nlet r = e.plot(x: u).histogram(bins: 2)\n";
    let host = Host::new("demo");
    let ran = run_of(&host, "scripts/first.zeff", first, false);
    assert_eq!(ran["exit_code"], 0, "{ran}");
    let ran = run_of(&host, "scripts/second.zeff", second, false);
    assert_eq!(ran["exit_code"], 0, "{ran}");
    // The outcome of a run lists the plots of its own script.
    assert_eq!(
        ran["plots"]
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["name"].as_str().unwrap().to_string())
            .collect::<Vec<_>>(),
        ["q", "r"]
    );
    assert_eq!(
        host.plots_kept(),
        ["scripts/first.zeff", "scripts/second.zeff"]
    );
    // Both scripts' plots are held, each by its script, its text and its line.
    let p = shown(&host, "scripts/first.zeff", first, 2);
    assert_eq!(
        (&p["ran"], &p["held"]),
        (&Value::Bool(true), &Value::Bool(true)),
        "{p}"
    );
    assert!(p["svg"].is_string());
    for line in [2, 3] {
        let plot = shown(&host, "scripts/second.zeff", second, line);
        assert_eq!(plot["held"], true, "line {line}");
    }
    assert_ne!(
        p["svg"],
        shown(&host, "scripts/second.zeff", second, 2)["svg"]
    );
    // A script's plots are its own: the other's text under its name is not held, nor is a
    // script that never ran.
    assert_eq!(shown(&host, "scripts/first.zeff", second, 2)["ran"], false);
    assert_eq!(shown(&host, "scripts/third.zeff", first, 2)["ran"], false);
    // A run of the first script again, edited, replaces its plots alone: its old text is
    // held no more, its new one is, and the second script's are as they were.
    let edited = "let d = frame(x = [1.0, 2, 3], y = [9.0, 4, 7])\nlet p = d.scatter(x, y)\n";
    let before = shown(&host, "scripts/second.zeff", second, 3);
    assert_eq!(
        run_of(&host, "scripts/first.zeff", edited, false)["exit_code"],
        0
    );
    assert_eq!(shown(&host, "scripts/first.zeff", first, 2)["ran"], false);
    let again = shown(&host, "scripts/first.zeff", edited, 2);
    assert_eq!(again["held"], true);
    assert_ne!(again["svg"], p["svg"]);
    assert_eq!(shown(&host, "scripts/second.zeff", second, 3), before);
    assert_eq!(
        host.plots_kept(),
        ["scripts/second.zeff", "scripts/first.zeff"]
    );
    // A script that is gone takes its plots with it; so does a folder with what lay in it.
    assert!(!host.remove("scripts/second.zeff"));
    assert_eq!(host.plots_kept(), ["scripts/first.zeff"]);
    assert_eq!(shown(&host, "scripts/second.zeff", second, 3)["ran"], false);
    host.remove("scripts");
    assert!(host.plots_kept().is_empty());
}

#[test]
fn a_run_made_aside_keeps_its_plots_and_leaves_the_last_run_s_frames_and_prints_as_they_were() {
    // The interface brings back the plots of a script that is not the one its page shows the
    // results of by a run made aside: nothing of the last run is taken from under the page.
    let shown_script = "let e = frame(u = [1.0, 2, 3, 4], v = [1.0, 0, 1, 0])\ne\n";
    let other = "let d = frame(x = [1.0, 2, 3], y = [2.0, 4, 7])\nlet p = d.scatter(x, y)\n";
    let host = Host::new("demo");
    assert_eq!(
        run_of(&host, "scripts/main.zeff", shown_script, false)["exit_code"],
        0
    );
    let prints = host.printed_at("scripts/main.zeff", shown_script, 60);
    assert!(host.frame("e").is_some());
    let aside = run_of(&host, "scripts/other.zeff", other, true);
    assert_eq!(aside["exit_code"], 0, "{aside}");
    // It lists its plots and no frame, and its plots are held.
    assert_eq!(aside["frames"], serde_json::json!([]));
    assert_eq!(aside["plots"][0]["name"], "p");
    assert_eq!(shown(&host, "scripts/other.zeff", other, 2)["held"], true);
    // The last run is still the page's: its frame, its prints at a width, and no frame of
    // the run made aside.
    assert!(host.frame("e").is_some());
    assert!(host.frame("d").is_none());
    assert_eq!(
        host.printed_at("scripts/main.zeff", shown_script, 60),
        prints
    );
    assert!(prints.contains("\"statements\": ["));
    // The same run not made aside takes the last run's place, as every run did.
    assert_eq!(
        run_of(&host, "scripts/other.zeff", other, false)["exit_code"],
        0
    );
    assert!(host.frame("d").is_some());
    assert!(host.frame("e").is_none());
    assert!(
        host.printed_at("scripts/main.zeff", shown_script, 60)
            .contains("\"statements\": null")
    );
}

#[test]
fn the_plots_of_the_script_run_longest_ago_are_let_go_first_and_those_just_made_never() {
    // What is let go first when the budget of the plots kept is reached (open decision #298:
    // the build's to decide and record): the plots of the script whose latest run is the
    // oldest, then the next oldest; never those of the run just made.
    let text = |seed: u32| {
        format!(
            "let d = frame(x = [1.0, 2, 3, {seed}], y = [2.0, 4, 7, 9])\nlet p = d.scatter(x, y)\n"
        )
    };
    let script = |at: u32| format!("scripts/s{at}.zeff");
    let host = Host::new("demo");
    assert_eq!(host.plots_held(), 0);
    assert_eq!(run_of(&host, &script(1), &text(1), false)["exit_code"], 0);
    // The measure: eight bytes for each cell of the frame a plot is drawn from.
    let one = host.plots_held();
    assert!(one >= 4 * 2 * 8, "{one}");
    // Room for two scripts' plots, and a third is run: the first run's are let go.
    host.set_plots_budget(Some(2 * one));
    assert_eq!(run_of(&host, &script(2), &text(2), false)["exit_code"], 0);
    assert_eq!(host.plots_kept(), [script(1), script(2)]);
    assert_eq!(run_of(&host, &script(3), &text(3), false)["exit_code"], 0);
    assert_eq!(host.plots_kept(), [script(2), script(3)]);
    assert_eq!(host.plots_held(), 2 * one);
    // Let go, a script is as one that has not run: the host says so, and a run brings its
    // plots back, made aside or not, letting the oldest go in its turn.
    assert_eq!(shown(&host, &script(1), &text(1), 2)["ran"], false);
    assert_eq!(shown(&host, &script(2), &text(2), 2)["held"], true);
    // The second script run again is the newest: the third is now the oldest.
    assert_eq!(run_of(&host, &script(2), &text(2), false)["exit_code"], 0);
    assert_eq!(host.plots_kept(), [script(3), script(2)]);
    assert_eq!(run_of(&host, &script(1), &text(1), true)["exit_code"], 0);
    assert_eq!(host.plots_kept(), [script(2), script(1)]);
    assert_eq!(shown(&host, &script(1), &text(1), 2)["held"], true);
    assert_eq!(shown(&host, &script(3), &text(3), 2)["ran"], false);
    // With room for none, the plots of the run just made are kept all the same.
    host.set_plots_budget(Some(0));
    assert_eq!(run_of(&host, &script(3), &text(3), false)["exit_code"], 0);
    assert_eq!(host.plots_kept(), [script(3)]);
    assert_eq!(shown(&host, &script(3), &text(3), 2)["held"], true);
    // Two plots drawn from one frame count that frame once.
    let two = "let d = frame(x = [1.0, 2, 3, 3], y = [2.0, 4, 7, 9])\n\
               let p = d.scatter(x, y)\nlet q = d.scatter(y, x)\n";
    assert_eq!(run_of(&host, &script(4), two, false)["exit_code"], 0);
    assert_eq!(host.plots_kept(), [script(4)]);
    assert_eq!(host.plots_held(), one);
    // By default the budget is a quarter of the run's: these small plots are all kept.
    host.set_plots_budget(None);
    for at in 5..9 {
        assert_eq!(run_of(&host, &script(at), &text(at), false)["exit_code"], 0);
    }
    assert_eq!(host.plots_kept().len(), 5);
}

#[test]
fn a_causal_graph_drawn_is_the_file_export_writes_byte_for_byte() {
    // The app takes a causal graph's drawing as it takes every plot: the figure the engine
    // lays out for the statement's line, at the size of its place (it takes no scene of the
    // engine's browser interface, so the scene's version is nothing it reads). At the size
    // `export` was given, that figure is the file the released `zeff run` of 0.10.0 wrote
    // for the same script with the interface's `export` added
    // (`tests/scripts/figures/diagram-with-exports.zeff`), byte for byte.
    let text = read("tests/scripts/figures/diagram.zeff");
    let kept = read("tests/scripts/figures/diagram-figure-1.svg");
    let host = Host::new("demo");
    let done: Value = serde_json::from_str(&run(&host, &text).1).unwrap();
    assert_eq!(done["exit_code"], 0, "{done}");
    assert!(
        done["stdout"]
            .as_str()
            .unwrap()
            .starts_with("plot: causal graph, 3 nodes, 3 edges\n"),
        "{done}"
    );
    // One plot, of the statement itself (it is bound to no name), with no marks of a layer.
    assert_eq!(
        done["plots"],
        serde_json::json!([
            {"line": 7, "name": null, "kind": "diagram", "theme": "journal", "themed": false},
        ])
    );
    let plot: Value =
        serde_json::from_str(&host.plot_svg("scripts/main.zeff", &text, 7, 150.02, 93.13)).unwrap();
    assert_eq!(plot["held"], true, "{plot}");
    assert_eq!(plot["svg"].as_str().unwrap(), kept);
    // And by the other way the interface has of drawing a plot, a run with the `export`
    // added after the script: the same file.
    let with = read("tests/scripts/figures/diagram-with-exports.zeff");
    assert!(with.starts_with(text.as_str()));
    let other = Host::new("demo");
    let again: Value = serde_json::from_str(&run(&other, &with).1).unwrap();
    assert_eq!(again["exit_code"], 0, "{again}");
    assert_eq!(
        String::from_utf8(other.file("output/zemp-figure-1.svg").unwrap()).unwrap(),
        kept
    );
}

#[test]
fn a_plot_is_held_where_its_name_is_bound_again_and_where_a_later_statement_fails() {
    // The two limits of drawing a plot by a run with an `export` added after the script: the
    // plot of a name bound again further down, where the name at the end holds another value;
    // and the plot of a run that fails further down, which never reaches the lines added.
    let text = "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n\
                let p = pay.plot(x: educ, y: wage).points()\n\
                let p = pay.plot(x: educ).histogram(bins: 3)\n\
                let q = pay.scatter(wage, educ)\n\
                error(\"stop\")\n\
                let r = pay.scatter(educ, wage)\n";
    let host = Host::new("demo");
    let done: Value = serde_json::from_str(&run(&host, text).1).unwrap();
    assert_eq!(done["exit_code"], 1);
    let listed: Vec<(u64, String, String)> = done["plots"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| {
            (
                one["line"].as_u64().unwrap(),
                one["name"].as_str().unwrap().to_string(),
                one["kind"].as_str().unwrap().to_string(),
            )
        })
        .collect();
    assert_eq!(
        listed,
        [
            (2, "p".to_string(), "points".to_string()),
            (3, "p".to_string(), "bars".to_string()),
            (4, "q".to_string(), "points".to_string()),
        ]
    );
    let figure = |line: u32| -> String {
        let plot: Value =
            serde_json::from_str(&host.plot_svg("scripts/main.zeff", text, line, 120.0, 80.0))
                .unwrap();
        assert_eq!(plot["held"], true, "line {line}");
        plot["svg"].as_str().unwrap().to_string()
    };
    // Each is the plot of its own statement: the first `p` is the points, not the histogram.
    let (first, second, third) = (figure(2), figure(3), figure(4));
    assert_ne!(first, second);
    assert_ne!(first, third);
    // And each is what `export` writes for that plot at that size, in a script of its own.
    for (made, svg) in [
        ("pay.plot(x: educ, y: wage).points()", &first),
        ("pay.plot(x: educ).histogram(bins: 3)", &second),
        ("pay.scatter(wage, educ)", &third),
    ] {
        let alone = Host::new("demo");
        let script = format!(
            "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n\
             {made}.export(\"output/figure.svg\", size: [120, 80])\n"
        );
        assert!(run(&alone, &script).1.contains(r#""exit_code": 0"#));
        assert_eq!(
            String::from_utf8(alone.file("output/figure.svg").unwrap()).unwrap(),
            **svg,
            "{made}"
        );
    }
    // The statement after the one that failed made nothing.
    let after: Value =
        serde_json::from_str(&host.plot_svg("scripts/main.zeff", text, 6, 120.0, 80.0)).unwrap();
    assert_eq!(after["held"], false);
    assert_eq!(after["ran"], true);
}

/// A run of an example of Help in its session, with what it told and its outcome.
fn example(session: &Host, text: &str) -> (Vec<String>, Value) {
    let told: RefCell<Vec<String>> = RefCell::default();
    let done = session.run(
        zemp_worker::EXAMPLES_SCRIPT,
        text,
        &Asked::default(),
        never,
        &|json| {
            told.borrow_mut().push(json.to_string());
        },
    );
    (told.into_inner(), serde_json::from_str(&done).unwrap())
}

#[test]
fn an_example_runs_in_a_session_of_its_own_which_holds_nothing_of_a_reader_s_project() {
    // A reader's project whose file, names and frame would clash with an example's.
    let reader = Host::new("demo");
    assert!(reader.add_file("data/wages.csv", b"id,wage,hours\n9,1000,1\n"));
    let script = "let pay = import(\"data/wages.csv\")\nlet own = 7\nprint(pay.mean(wage))\n\
                  let p = dataset(wages).where(year == 2010).scatter(educ, log(wage))\n";
    let (_, done) = run(&reader, script);
    assert!(done.contains(r#""stdout": "1000\n""#), "{done}");
    let prints = reader.printed_at("scripts/main.zeff", script, 60);
    let plot = reader.plot_svg("scripts/main.zeff", script, 4, 120.0, 80.0);
    let frame = reader.frame("pay").unwrap();
    assert!(plot.contains(r#""held": true"#));

    // The session of the examples: the small file the engine's pages read stands at that
    // path, not the reader's; the datasets the engine ships are there; the clock is the
    // examples' own.
    let session = Host::examples();
    let (told, done) = example(
        &session,
        "let pay = import(\"data/wages.csv\")\nprint(pay.n_rows())\nprint(pay.mean(wage))\n\
         print(dataset(wages).n_rows() > 1000)\nprint(today())\n",
    );
    assert_eq!(done["exit_code"], 0, "{done}");
    assert_eq!(done["stdout"], "3\n24.53333\ntrue\n2026-11-01\n");
    // It tells its steps as a run does.
    assert!(told.iter().any(|one| one.contains(r#""type": "started""#)));
    assert!(told.iter().any(|one| one.contains(r#""type": "output""#)));
    assert!(told.iter().any(|one| one.contains(r#""type": "finished""#)));

    // A name of the reader's script is no name here, and the engine says so of the script
    // the examples are run as.
    let (_, done) = example(&session, "print(own)\n");
    assert_ne!(done["exit_code"], 0);
    let said = done["stderr"].as_str().unwrap();
    assert!(said.contains("own"), "{said}");
    assert!(said.contains(" --> examples.zeff:1:"), "{said}");
    // Nor is a frame of the reader's run.
    assert!(session.frame("pay").is_none());

    // What an example writes is written in its own session, and not into the reader's project.
    // (From Zeff 0.11.0 a script writes into `output/` and nowhere else, an example too.)
    let (_, done) = example(
        &session,
        "let pay = import(\"data/wages.csv\")\npay.save(\"output/made.csv\")\n\
         let p = pay.scatter(hours, wage)\n",
    );
    assert_eq!(done["exit_code"], 0, "{done}");
    assert!(session.file("output/made.csv").is_some());
    assert!(reader.file("output/made.csv").is_none());
    // Its plot is laid out as a run's is.
    let drawn: Value = serde_json::from_str(&session.plot_svg(
        zemp_worker::EXAMPLES_SCRIPT,
        "let pay = import(\"data/wages.csv\")\npay.save(\"output/made.csv\")\n\
         let p = pay.scatter(hours, wage)\n",
        3,
        120.0,
        80.0,
    ))
    .unwrap();
    assert_eq!(drawn["held"], true);
    assert!(drawn["svg"].as_str().unwrap().contains("<svg"));

    // The reader's session is as it was: its file, its prints, its plot and its frame.
    assert_eq!(
        reader.file("data/wages.csv").unwrap(),
        b"id,wage,hours\n9,1000,1\n"
    );
    assert_eq!(reader.printed_at("scripts/main.zeff", script, 60), prints);
    assert_eq!(
        reader.plot_svg("scripts/main.zeff", script, 4, 120.0, 80.0),
        plot
    );
    assert_eq!(reader.frame("pay").unwrap(), frame);
}

#[test]
fn a_seeded_example_prints_the_same_twice_each_in_a_session_made_afresh() {
    let text = "dist.normal(mean: 100, sd: 15).draw(5, seed: 42)\n";
    let (_, first) = example(&Host::examples(), text);
    let (_, second) = example(&Host::examples(), text);
    assert_eq!(first["exit_code"], 0, "{first}");
    assert!(!first["stdout"].as_str().unwrap().is_empty());
    assert_eq!(first["stdout"], second["stdout"]);
    assert_eq!(first["statements"], second["statements"]);
}

/// A clock for a test: 27 December 2026, 14:03:22, and a second more at each asking.
fn ticking() -> Option<i64> {
    use std::sync::atomic::{AtomicI64, Ordering};
    static ASKED: AtomicI64 = AtomicI64::new(0);
    Some(1_798_380_202_000_000 + ASKED.fetch_add(1, Ordering::SeqCst) * 1_000_000)
}

/// The script of the clock's tests: the three calls that read it, `now()` twice.
const CLOCK: &str =
    "print(now())\nprint(today())\nlet two = timer(1 + 1)\nprint(two)\nprint(now())\n";

#[test]
fn a_project_given_a_clock_reads_it_afresh_at_each_asking_and_each_use_is_noted() {
    // Release 0.5, step 5; Language Reference, section 3.8, the row `today()` and `now()`.
    let host = Host::new("demo");
    host.read_clock_from(ticking);
    let done: Value = serde_json::from_str(&run(&host, CLOCK).1).unwrap();
    assert_eq!(done["exit_code"], 0, "{done}");
    let printed: Vec<&str> = done["stdout"].as_str().unwrap().lines().collect();
    assert_eq!(printed.len(), 4, "{done}");
    // `now()` is the wall clock's time with no zone, and `today()` its day.
    assert!(printed[0].starts_with("2026-12-27T14:"), "{}", printed[0]);
    assert_eq!(printed[1], "2026-12-27");
    assert_eq!(printed[2], "2");
    // Read afresh: the second `now()` is later than the first. (Texts of one form and one
    // day compare as their times do.)
    assert!(printed[3].starts_with("2026-12-27T14:"), "{}", printed[3]);
    assert!(
        printed[3] > printed[0],
        "{} then {}",
        printed[0],
        printed[3]
    );
    // Each use of `now()` and of `today()` is noted (W0703), with the value it read and the
    // line; `timer` notes the time between its two readings, which here is one asking.
    let each = done["statements"].as_array().unwrap();
    let said = |at: usize| each[at]["stderr"].as_str().unwrap().to_string();
    assert!(
        said(0).starts_with(&format!(
            "note[W0703]: now() read the clock: {} (line 1)\n",
            printed[0]
        )),
        "{}",
        said(0)
    );
    assert!(
        said(1).starts_with("note[W0703]: today() read the clock: 2026-12-27 (line 2)\n"),
        "{}",
        said(1)
    );
    assert_eq!(said(2), "note: elapsed time 1.000 s (line 3)\n");
    assert_eq!(said(3), "");
    assert!(
        said(4).starts_with(&format!(
            "note[W0703]: now() read the clock: {} (line 5)\n",
            printed[3]
        )),
        "{}",
        said(4)
    );
    // A second run reads the clock again: nothing of the first is served in its place.
    let again: Value = serde_json::from_str(&run(&host, CLOCK).1).unwrap();
    let later = again["stdout"].as_str().unwrap().lines().next().unwrap();
    assert!(later > printed[3], "{} then {later}", printed[3]);
}

#[test]
fn a_project_with_a_fixed_clock_prints_that_instant_to_the_microsecond() {
    let host = Host::new("demo");
    // 27 December 2026, 14:03:22 and a half second.
    host.set_clock(1_798_380_202_500_000);
    let done: Value = serde_json::from_str(&run(&host, CLOCK).1).unwrap();
    assert_eq!(done["exit_code"], 0, "{done}");
    assert_eq!(
        done["stdout"],
        "2026-12-27T14:03:22.500000\n2026-12-27\n2\n2026-12-27T14:03:22.500000\n"
    );
    assert!(
        done["stderr"]
            .as_str()
            .unwrap()
            .contains("note: elapsed time 0.000 s (line 3)\n"),
        "{done}"
    );
}

#[test]
fn a_project_never_given_a_clock_has_none_and_the_examples_of_help_keep_their_own() {
    // A host that is given no clock is as Zemp Lite was from 0.1 to 0.4.1: each of the three
    // calls ends the run as a fault of the engine, naming itself. The browser's build gives
    // a reader's project the device's clock (`browser.rs`), so no reader meets this now.
    let host = Host::new("demo");
    for (text, name) in [
        ("print(now())\n", "now"),
        ("print(today())\n", "today"),
        ("let two = timer(1 + 1)\n", "timer"),
    ] {
        let done: Value = serde_json::from_str(&run(&host, text).1).unwrap();
        assert_eq!(done["exit_code"], 2, "{done}");
        assert!(
            done["stderr"].as_str().unwrap().starts_with(&format!(
                "error[Z9001]: internal error: this is a bug in Zeff, not in your script (`{name}` was called in a run that has no clock)\n"
            )),
            "{done}"
        );
    }
    // The session of Help's examples has the fixed clock of the engine's own examples, 1
    // November 2026 at 09:30, whatever clock a reader's project reads: a page's example
    // prints what its page says.
    let session = Host::examples();
    let (_, done) = example(&session, "print(today())\nprint(now())\n");
    assert_eq!(done["exit_code"], 0, "{done}");
    assert_eq!(done["stdout"], "2026-11-01\n2026-11-01T09:30:00\n");
}

#[test]
fn a_budget_given_to_the_host_judges_a_run_a_filter_and_a_report_alike() {
    // Zemp Lite 0.5, step 7 (Zemp Desktop's point 9): a program around the host gives it the
    // memory a run may use, and a filter of rows and a report are judged against the same.
    // This test is the second caller: a browser gives none.
    let script = "let w = dataset(wages)\nprint(w.n_rows())\n";
    let refused = "more than the budget of 2.0 MB";
    let exit = |done: &str| {
        serde_json::from_str::<Value>(done).unwrap()["exit_code"]
            .as_i64()
            .unwrap()
    };
    let host = Host::new("demo");
    // Nothing given: the browser's default, in which the dataset is read.
    let (_, done) = run(&host, script);
    assert_eq!(exit(&done), 0, "{done}");
    let filtered: Value = serde_json::from_str(&host.filter("w", "year >= 2010", never)).unwrap();
    assert_eq!(filtered["ok"], true, "{filtered}");

    // Two megabytes given: the run is refused in the engine's words, with the budget named.
    host.give_budget(Some(2_000_000));
    let (_, done) = run(&host, script);
    assert_eq!(exit(&done), 1, "{done}");
    let said: Value = serde_json::from_str(&done).unwrap();
    assert!(
        said["stderr"].as_str().unwrap().contains("error[Z0704]")
            && said["stderr"].as_str().unwrap().contains(refused),
        "{done}"
    );
    // The filter keeps rows of the frame that run left (release 0.5, step 28), under the
    // same budget, and is refused.
    let filtered: Value = serde_json::from_str(&host.filter("w", "year >= 2010", never)).unwrap();
    assert_eq!(filtered["ok"], false, "{filtered}");
    assert!(
        filtered["said"].as_str().unwrap().contains("Z0704"),
        "{filtered}"
    );
    // And the report: what it reports is the refusal under that budget.
    let report: Value =
        serde_json::from_str(&host.report("scripts/main.zeff", script, "aarch64 macos")).unwrap();
    assert_eq!(report["ok"], true, "{report}");
    assert_eq!(report["code"], "Z0704", "{report}");
    assert!(
        report["text"].as_str().unwrap().contains(refused),
        "{report}"
    );

    // The project's own `memory` comes first, as it does in a browser.
    let manifest = format!(
        "[project]\nname = \"demo\"\nzeff = \"{}\"\nedition = \"preview\"\nmemory = \"64MB\"\n",
        engine_version()
    );
    assert!(host.add_file("zeff.toml", manifest.as_bytes()));
    let (_, done) = run(&host, script);
    assert_eq!(exit(&done), 0, "{done}");
    let filtered: Value = serde_json::from_str(&host.filter("w", "year >= 2010", never)).unwrap();
    assert_eq!(filtered["ok"], true, "{filtered}");

    // Taken back, with no `memory` in the project: the browser's default again.
    let plain = manifest.replace("memory = \"64MB\"\n", "");
    assert!(host.add_file("zeff.toml", plain.as_bytes()));
    let (_, done) = run(&host, script);
    assert_eq!(exit(&done), 1, "{done}");
    host.give_budget(None);
    let (_, done) = run(&host, script);
    assert_eq!(exit(&done), 0, "{done}");
    let report: Value =
        serde_json::from_str(&host.report("scripts/main.zeff", script, "aarch64 macos")).unwrap();
    assert_eq!(report["ok"], false, "{report}");
}

#[test]
fn a_kept_plot_is_drawn_under_a_view_with_the_frame_of_its_layout_and_gives_its_scene() {
    // Open decision #350, points 1, 2 and 7 (Zemp Lite 0.5, step 15): the viewer reads the
    // values under the pointer from the engine's scene and finds the mark from the frame of
    // the layout. Nothing is run for either.
    let text = read("tests/scripts/example/scripts/main.zeff");
    let host = Host::new("scratch");
    let told: RefCell<Vec<String>> = RefCell::default();
    let script = "scripts/main.zeff";
    host.run(script, &text, &Asked::default(), never, &|json| {
        told.borrow_mut().push(json.to_string())
    });
    let events = told.borrow().len();
    let json = |line: &str| -> Value { serde_json::from_str(line).unwrap() };
    // Under a view that asks nothing, the figure is the figure without a view, byte for
    // byte, and comes with its frame: the panel's place in points and its two scales.
    let plain = json(&host.plot_shown(script, &text, 16, 150.02, 93.13, Some("light")));
    let seen = json(&host.plot_seen(script, &text, 16, (150.02, 93.13), Some("light"), "{}"));
    assert_eq!(seen["svg"], plain["svg"]);
    assert!(plain.get("frame").is_none());
    let frame = &seen["frame"];
    assert_eq!(frame["coord"], "cartesian");
    let panel = &frame["panels"][0];
    assert_eq!(panel["panel"], 0);
    for side in ["left", "top", "width", "height"] {
        assert!(panel[side].as_f64().unwrap() > 0.0, "{side}");
    }
    assert_eq!(panel["across"]["scale"], "x");
    assert_eq!(panel["up"]["scale"], "y");
    assert_eq!(frame["limits"], serde_json::json!({"x": null, "y": null}));
    // The scene: every mark in the units of the data, each point with the row it is drawn
    // from, and for each layer the script wrote whether it is spread at random.
    let scene = json(&host.plot_scene(script, &text, 16, "{}"));
    assert_eq!(scene["type"], "scene");
    assert_eq!(scene["held"], true);
    let layers = scene["scene"]["panels"][0]["layers"].as_array().unwrap();
    assert_eq!(scene["jitter"].as_array().unwrap().len(), layers.len());
    assert!(
        scene["jitter"]
            .as_array()
            .unwrap()
            .iter()
            .all(|one| one == false)
    );
    let points = layers
        .iter()
        .find(|layer| layer["mark"] == "points")
        .unwrap();
    assert_eq!(
        points["x"].as_array().unwrap().len(),
        points["rows"].as_array().unwrap().len()
    );
    assert!(points["data"].is_string());
    // A histogram's bins say how many rows each is drawn from.
    let bins = json(&host.plot_scene(script, &text, 20, "{}"));
    let layer = &bins["scene"]["panels"][0]["layers"][0];
    assert_eq!(layer["computed"], "bins");
    assert_eq!(layer["values"][0]["name"], "count");
    // A layer the script spreads at random is said to be.
    let spread =
        "let wages = dataset(wages)\nwages.plot(x: educ, y: wage).points(jitter: 0.3).lines()\n";
    run_of(&host, "scripts/spread.zeff", spread, true);
    let said = json(&host.plot_scene("scripts/spread.zeff", spread, 2, "{}"));
    assert_eq!(said["jitter"], serde_json::json!([true, false]));
    // What is no view is refused in the engine's words, and a statement with no plot of its
    // own, or a text the engine did not run, is not held.
    let no_view = json(&host.plot_scene(script, &text, 16, "{\"z\": 1}"));
    assert_eq!(no_view["type"], "error");
    assert!(
        no_view["message"]
            .as_str()
            .unwrap()
            .contains("`z` is no part of a view")
    );
    let refused = json(&host.plot_seen(script, &text, 16, (150.02, 93.13), None, "[]"));
    assert_eq!(refused["type"], "error");
    assert_eq!(
        json(&host.plot_scene(script, &text, 4, "{}"))["held"],
        false
    );
    let other = json(&host.plot_scene(script, "print(1)\n", 16, "{}"));
    assert_eq!(
        (&other["ran"], &other["held"]),
        (&Value::Bool(false), &Value::Bool(false))
    );
    // A view with limits is the engine's own: the frame says the limits it set.
    let near = json(&host.plot_seen(
        script,
        &text,
        20,
        (150.02, 93.13),
        Some("light"),
        "{\"x\": [2.5, 3.5], \"fit\": true}",
    ));
    assert_eq!(near["frame"]["limits"]["x"], serde_json::json!([2.5, 3.5]));
    assert!(near["frame"]["limits"]["y"].is_array());
    // Nothing was run for any of it.
    assert_eq!(told.borrow().len(), events);
}

#[test]
fn a_causal_graph_says_where_its_variables_stand_and_is_drawn_with_them_moved() {
    // Open decisions #350, point 8, and #193 (Zemp Lite 0.5, step 17): a variable dragged
    // in the viewer changes no script. The view gives every variable its place on the grid
    // of `g.plot(at:)`, and the figure is the one a script that writes those places draws.
    let graph = "let g = dag {\n    ability -> training -> productivity\n    ability -> productivity\n    training -> tenure -> productivity\n    [age, region] -> training\n    latent ability\n}\n";
    let text = format!("{graph}let drawn = g.plot(exposure: training, outcome: productivity)\n");
    let host = Host::new("scratch");
    let script = "scripts/main.zeff";
    host.run(script, &text, &Asked::default(), never, &|_| {});
    let json = |line: &str| -> Value { serde_json::from_str(line).unwrap() };
    let size = (150.02, 93.13);
    let plain = json(&host.plot_shown(script, &text, 8, size.0, size.1, Some("light")));
    let seen = json(&host.plot_seen(script, &text, 8, size, Some("light"), "{}"));
    assert_eq!(seen["svg"], plain["svg"]);
    assert!(plain.get("graph").is_none());
    // Where the diagram stands: the outline of each variable in the order of the graph, the
    // line of each arrow, the step of the grid and each variable's place on it.
    let stands = &seen["graph"];
    assert_eq!(stands["placed"], false);
    let nodes = stands["nodes"].as_array().unwrap();
    let scene = json(&host.plot_scene(script, &text, 8, "{}"));
    let named: Vec<&str> = scene["scene"]["graph"]["nodes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|node| node["id"].as_str().unwrap())
        .collect();
    assert_eq!(nodes.len(), named.len());
    assert_eq!(nodes.len(), 6);
    let svg = seen["svg"].as_str().unwrap();
    for (node, name) in nodes.iter().zip(&named) {
        // The outline is the engine's own: the figure draws the same rectangle, or for the
        // latent variable the ellipse that begins at the middle of its left side.
        let (left, top) = (
            node["left"].as_f64().unwrap(),
            node["top"].as_f64().unwrap(),
        );
        let (width, height) = (
            node["width"].as_f64().unwrap(),
            node["height"].as_f64().unwrap(),
        );
        assert!(left > 0.0 && top > 0.0 && width > 0.0 && height > 0.0);
        let group = svg
            .split(&format!("<g id=\"node-{name}\">"))
            .nth(1)
            .unwrap()
            .split("</g>")
            .next()
            .unwrap();
        let drawn = if *name == "ability" {
            format!("d=\"M{} {}", number(left), number(top + height / 2.0))
        } else {
            format!("x=\"{}\" y=\"{}\"", number(left), number(top))
        };
        assert!(group.contains(&drawn), "{name}: {drawn} in {group}");
    }
    let edges = stands["edges"].as_array().unwrap();
    assert_eq!(
        edges.len(),
        scene["scene"]["graph"]["edges"].as_array().unwrap().len()
    );
    assert!(
        edges
            .iter()
            .all(|edge| edge.as_str().unwrap().starts_with('M'))
    );
    let step = (
        stands["step"][0].as_f64().unwrap(),
        stands["step"][1].as_f64().unwrap(),
    );
    assert!(step.0 > 0.0 && step.1 > 0.0);
    // The places the layout chose, counted from the variable furthest left and the one
    // furthest up: a step down the page from one layer to the next.
    let at: Vec<(f64, f64)> = stands["at"]
        .as_array()
        .unwrap()
        .iter()
        .map(|place| (place[0].as_f64().unwrap(), place[1].as_f64().unwrap()))
        .collect();
    assert_eq!(at.len(), 6);
    assert!(at.iter().any(|place| place.0 == 0.0));
    assert!(at.iter().any(|place| place.1 == 0.0));
    assert!(at.iter().all(|place| place.0 >= 0.0 && place.1 >= 0.0));

    // Moved: `tenure` a step and a half to the right of where it stood, every other
    // variable where the layout put it, to the hundredth of a step the statement writes.
    let round = |value: f64| (value * 100.0).round() / 100.0;
    let tenure = named.iter().position(|name| *name == "tenure").unwrap();
    let mut placed: Vec<(f64, f64)> = at
        .iter()
        .map(|place| (round(place.0), round(place.1)))
        .collect();
    placed[tenure].0 += 1.5;
    let view = format!(
        "{{\"at\": [{}]}}",
        placed
            .iter()
            .map(|place| format!("[{}, {}]", place.0, place.1))
            .collect::<Vec<_>>()
            .join(", ")
    );
    let moved = json(&host.plot_seen(script, &text, 8, size, Some("light"), &view));
    assert_eq!(moved["type"], "plot", "{moved}");
    assert_ne!(moved["svg"], plain["svg"]);
    // The places it says it shows are the places asked for, and the script still places none.
    assert_eq!(moved["graph"]["placed"], false);
    for (shown, asked) in moved["graph"]["at"].as_array().unwrap().iter().zip(&placed) {
        assert_eq!(shown[0].as_f64().unwrap(), asked.0);
        assert_eq!(shown[1].as_f64().unwrap(), asked.1);
    }
    // The same figure, byte for byte, as a script that writes those places in `at:`.
    let written = format!(
        "{graph}let drawn = g.plot(exposure: training, outcome: productivity, at: {{{}}})\n",
        named
            .iter()
            .zip(&placed)
            .map(|(name, place)| format!("{name}: [{}, {}]", place.0, place.1))
            .collect::<Vec<_>>()
            .join(", ")
    );
    let other = Host::new("scratch");
    other.run(script, &written, &Asked::default(), never, &|_| {});
    let by_script = json(&other.plot_seen(script, &written, 8, size, Some("light"), "{}"));
    assert_eq!(by_script["type"], "plot", "{by_script}");
    assert_eq!(by_script["svg"], moved["svg"]);
    assert_eq!(by_script["graph"]["placed"], true);
    assert_eq!(by_script["graph"]["at"], moved["graph"]["at"]);
    assert_eq!(by_script["graph"]["nodes"], moved["graph"]["nodes"]);
    // Nothing was run for the view, and the kept plot is as its script made it.
    assert_eq!(
        json(&host.plot_seen(script, &text, 8, size, Some("light"), "{}"))["svg"],
        plain["svg"]
    );

    // What cannot be: a view that places some of the variables, and one on a plot of marks.
    let few = json(&host.plot_seen(script, &text, 8, size, Some("light"), "{\"at\": [[0, 0]]}"));
    assert_eq!(few["type"], "error");
    assert_eq!(
        few["message"],
        "`at` of a view places every node of the diagram: this one has 6, and 1 are placed"
    );
    let wrong = json(&host.plot_seen(script, &text, 8, size, Some("light"), "{\"at\": [[0]]}"));
    assert_eq!(wrong["type"], "error");
    assert!(
        wrong["message"]
            .as_str()
            .unwrap()
            .starts_with("`at` of a view is the column and the row")
    );
    let marks = "let d = frame(x = [1.0, 2.0], y = [2.0, 3.0])\nlet p = d.scatter(x, y)\n";
    host.run(
        "scripts/marks.zeff",
        marks,
        &Asked::default(),
        never,
        &|_| {},
    );
    let none = json(&host.plot_seen(
        "scripts/marks.zeff",
        marks,
        2,
        size,
        Some("light"),
        "{\"at\": [[0, 0]]}",
    ));
    assert_eq!(none["type"], "error");
    assert_eq!(
        none["message"],
        "this plot draws no diagram, and `at` of a view places the nodes of one"
    );
    assert!(
        json(&host.plot_seen("scripts/marks.zeff", marks, 2, size, Some("light"), "{}"))
            .get("graph")
            .is_none()
    );
}

/// A length as the engine's figure writes it.
fn number(value: f64) -> String {
    let rounded = (value * 1000.0).round() / 1000.0;
    format!("{rounded}")
}

#[test]
fn a_view_of_a_kept_plot_is_written_as_a_script_writes_it() {
    // Open decision #350, point 5 (Zemp Lite 0.5, step 18): what Save adds to a plot's
    // statement. A scale is said once in Zeff, so the call that sets the limits repeats the
    // kind, the breaks and the labels the script gave the axis; a hidden group is a condition
    // on the rows, with the limits and the colours the figure has.
    let text = "let t = frame(a = [1.0, 2, 3, 4, 5, 6], b = [1.0, 10, 100, 20, 30, 40], \
                g = [\"u\", \"v\", \"w\", NA, \"v\", \"say \\\"w\\\"\"], k = [true, false, true, true, false, false], \
                d = [date(\"2020-01-01\"), date(\"2020-02-01\"), date(\"2020-03-01\"), date(\"2020-04-01\"), date(\"2020-05-01\"), date(\"2020-06-01\")])\n\
                let few = t.where(a < 3)\n\
                let logged = t.plot(x: a, y: b).points().scale_y(type: log, breaks: [1, 10, 100], labels: [\"one\", \"ten\", \"many\"])\n\
                let days = t.plot(x: d, y: b).lines().scale_x(labels: \"%b %Y\")\n\
                let groups = t.plot(x: a, y: b, color: g).points()\n\
                let two = t.plot(x: a, y: b, shape: k, color: g).points()\n\
                let named = t.plot(x: a, y: b, color: g).points().text(data: few, label: g)\n\
                let one = t.plot(x: a, y: b).points()\n\
                let graph = dag { a -> b }\n\
                let drawn = graph.plot()\n";
    let host = Host::new("demo");
    let script = "scripts/main.zeff";
    let done: Value = serde_json::from_str(&run(&host, text).1).unwrap();
    assert_eq!(done["exit_code"], 0, "{done}");
    let of = |line: u32, view: &str| -> Value {
        let said: Value =
            serde_json::from_str(&host.plot_writes(script, text, line, view)).unwrap();
        assert_eq!(said["type"], "writes", "{said}");
        assert_eq!(said["message"], "", "{said}");
        said
    };
    // A plain view adds nothing.
    let plain = of(3, "{}");
    assert_eq!(plain["calls"], serde_json::json!([]));
    assert_eq!(plain["rows"], Value::Null);
    // The limits the reader set are written as they are, with all the script says of the axis.
    assert_eq!(
        of(3, "{\"x\":[2,4.5],\"y\":[2,200]}")["calls"],
        serde_json::json!([
            ".scale_x(limits: [2, 4.5])",
            ".scale_y(type: log, limits: [2, 200], breaks: [1, 10, 100], labels: [\"one\", \"ten\", \"many\"])"
        ])
    );
    // On an axis of dates, as days, or as times where one is no midnight; a pattern stays.
    let day = 86_400_000_000_i64;
    let from = 18_293 * day;
    assert_eq!(
        of(
            4,
            &format!("{{\"x\":[{from},{}],\"y\":[0,50]}}", from + 40 * day)
        )["calls"][0],
        ".scale_x(limits: [date(\"2020-02-01\"), date(\"2020-03-12\")], labels: \"%b %Y\")"
    );
    assert_eq!(
        of(
            4,
            &format!(
                "{{\"x\":[{from},{}],\"y\":[0,50]}}",
                from + 40 * day + day / 2
            )
        )["calls"][0],
        ".scale_x(limits: [datetime(\"2020-02-01 00:00:00\"), datetime(\"2020-03-12 12:00:00\")], labels: \"%b %Y\")"
    );
    // The categories of `g` are "say \"w\"", "u", "v", "w" and those with none. The first
    // hidden: its row goes and the rows with none stay, the colours of the rest are kept,
    // and so are the limits of both axes.
    let hidden = |places: &[usize]| {
        let keys: Vec<String> = places
            .iter()
            .map(|place| format!("{{\"scale\":\"color\",\"place\":{place}}}"))
            .collect();
        format!("{{\"hidden\":[{}]}}", keys.join(","))
    };
    let first = of(5, &hidden(&[1]));
    assert_eq!(first["rows"], "g != \"say \\\"w\\\"\" || is_missing(g)");
    assert_eq!(
        first["calls"],
        serde_json::json!([
            ".scale_x(limits: [0.75, 6.25])",
            ".scale_y(limits: [-3.95, 104.95])",
            ".scale(color: [\"#56B4E9\", \"#009E73\", \"#F0E442\"])"
        ])
    );
    // The last hidden: the colours are dealt as they were, and none is written.
    assert_eq!(of(5, &hidden(&[4]))["calls"].as_array().unwrap().len(), 2);
    // Several, those with none, and all but one.
    assert_eq!(
        of(5, &hidden(&[1, 2]))["rows"],
        "(g != \"say \\\"w\\\"\" && g != \"u\") || is_missing(g)"
    );
    assert_eq!(of(5, &hidden(&[5]))["rows"], "!is_missing(g)");
    assert_eq!(of(5, &hidden(&[1, 2, 4, 5]))["rows"], "g == \"v\"");
    assert_eq!(of(5, &hidden(&[1, 2, 3, 4]))["rows"], "is_missing(g)");
    assert_eq!(of(5, &hidden(&[1, 2, 3]))["none"], false);
    assert_eq!(of(5, &hidden(&[1, 2, 3, 4, 5]))["none"], true);
    // Two legends: one condition for each, and the shape that stays keeps its form.
    let both = of(
        6,
        "{\"hidden\":[{\"scale\":\"shape\",\"place\":1},{\"scale\":\"color\",\"place\":5}]}",
    );
    assert_eq!(both["rows"], "!is_missing(g) && k == true");
    assert_eq!(both["calls"][2], ".scale(shape: [\"triangle\"])");
    // A layer with a frame of its own has a condition of its own, of the values it holds.
    let own = of(7, &hidden(&[2]));
    assert_eq!(own["rows"], "g != \"u\" || is_missing(g)");
    assert_eq!(own["own"], serde_json::json!(["g == \"v\""]));
    assert_eq!(of(7, &hidden(&[1]))["own"], serde_json::json!([null]));
    // A diagram has no limits; a line with no plot is not held; and what a plot cannot be
    // asked is said in the engine's words.
    assert_eq!(of(10, "{}")["calls"], serde_json::json!([]));
    assert_eq!(of(2, "{}")["held"], false);
    let wrong: Value =
        serde_json::from_str(&host.plot_writes(script, text, 8, &hidden(&[1]))).unwrap();
    assert_eq!(wrong["calls"], Value::Null);
    assert!(
        wrong["message"]
            .as_str()
            .unwrap()
            .contains("no legend of `color`"),
        "{wrong}"
    );
    let bad: Value = serde_json::from_str(&host.plot_writes(script, text, 8, "[]")).unwrap();
    assert_eq!(bad["type"], "error");
}

/// The first rows of a kept frame as the viewer has them, cell by cell.
fn first_rows(host: &Host, name: &str, rows: usize) -> Value {
    let page: Value = serde_json::from_str(&host.rows(name, 0, rows, &Shown::default())).unwrap();
    page["rows"].clone()
}

#[test]
fn an_import_preview_is_what_the_statement_reads() {
    // Release 0.5, step 19: the preview runs the statement the interface will write.
    let host = Host::new("demo");
    host.add_file(
        "data/people.csv",
        b"First Name,wage,born\nAda,10.5,1990-01-02\nBo,NA,1985-03-04\nCy,7,2001-12-31\n",
    );
    host.add_file("data/semi.txt", b"a;b\n1;2\n3;4\n");
    host.add_file("data/spaced.csv", b"a b c\n1 2 3\n4 5 6\n");
    let preview = |call: &str| -> Value {
        serde_json::from_str(&host.preview("scripts/main.zeff", call, 8, "", "")).unwrap()
    };
    let plain = preview("import(\"data/people.csv\")");
    assert_eq!(plain["type"], "preview");
    assert_eq!(plain["ok"], true, "{plain}");
    assert_eq!(plain["total"], 3);
    let variables: Vec<(&str, &str, u64, bool)> = plain["variables"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| {
            (
                one["name"].as_str().unwrap(),
                one["type"].as_str().unwrap(),
                one["missing"].as_u64().unwrap(),
                one["right"].as_bool().unwrap(),
            )
        })
        .collect();
    assert_eq!(
        variables,
        [
            ("First Name", "Str", 0, false),
            ("wage", "Float", 1, true),
            ("born", "Date", 0, false),
        ]
    );
    // A missing value is told apart from a text that reads "NA".
    assert_eq!(
        plain["rows"],
        serde_json::json!([
            ["Ada", "10.5", "1990-01-02"],
            ["Bo", null, "1985-03-04"],
            ["Cy", "7", "2001-12-31"],
        ])
    );
    let said = plain["said"].as_str().unwrap();
    assert!(
        said.contains("note: data/people.csv read as CSV: 3 rows × 3 variables, types guessed"),
        "{said}"
    );
    assert!(said.contains("1 value of wage read as NA"), "{said}");
    // Only as many rows as asked for.
    let two: Value = serde_json::from_str(&host.preview(
        "scripts/main.zeff",
        "import(\"data/people.csv\")",
        2,
        "",
        "",
    ))
    .unwrap();
    assert_eq!(two["rows"].as_array().unwrap().len(), 2);
    assert_eq!(two["total"], 3);

    // Each choice of the delimited reader, read as the statement with it reads.
    let names = |answer: &Value| -> Vec<String> {
        answer["variables"]
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["name"].as_str().unwrap().to_string())
            .collect()
    };
    let snake = preview("import(\"data/people.csv\", names: snake)");
    assert_eq!(names(&snake), ["first_name", "wage", "born"]);
    assert!(
        snake["said"]
            .as_str()
            .unwrap()
            .contains("`names: snake` renamed 1 column"),
        "{snake}"
    );
    let headless = preview("import(\"data/people.csv\", header: false)");
    assert_eq!(names(&headless), ["v1", "v2", "v3"]);
    assert_eq!(headless["total"], 4);
    let semi = preview("import(\"data/semi.txt\")");
    assert_eq!(names(&semi), ["a", "b"]);
    assert!(
        semi["said"]
            .as_str()
            .unwrap()
            .contains("delimiter `;` detected from the first line"),
        "{semi}"
    );
    let one_column = preview("import(\"data/spaced.csv\")");
    assert_eq!(names(&one_column), ["a b c"]);
    assert!(
        one_column["said"]
            .as_str()
            .unwrap()
            .contains("warning[W0603]")
    );
    let spaced = preview("import(\"data/spaced.csv\", delim: \" \")");
    assert_eq!(names(&spaced), ["a", "b", "c"]);

    // And the frame a run of the written statement gives has these rows.
    for call in [
        "import(\"data/people.csv\")",
        "import(\"data/people.csv\", header: false, names: snake)",
        "import(\"data/spaced.csv\", delim: \" \")",
    ] {
        let shown = preview(call);
        let ran = Host::new("demo");
        ran.add_file(
            "data/people.csv",
            b"First Name,wage,born\nAda,10.5,1990-01-02\nBo,NA,1985-03-04\nCy,7,2001-12-31\n",
        );
        ran.add_file("data/spaced.csv", b"a b c\n1 2 3\n4 5 6\n");
        let done = run_at(&ran, &format!("let people = {call}\n"), 0);
        assert_eq!(done["exit_code"], 0, "{done}");
        let read = first_rows(&ran, "people", 8);
        let cells: Vec<Vec<String>> = shown["rows"]
            .as_array()
            .unwrap()
            .iter()
            .map(|row| {
                row.as_array()
                    .unwrap()
                    .iter()
                    .map(|cell| cell.as_str().unwrap_or("NA").to_string())
                    .collect()
            })
            .collect();
        assert_eq!(serde_json::json!(cells), read, "{call}");
    }
}

#[test]
fn an_import_preview_leaves_the_last_run_as_it_was() {
    let host = Host::new("demo");
    host.add_file("data/plain.csv", b"id,wage\n1,10.5\n2,NA\n");
    let text = "let wages = dataset(wages)\nlet few = wages.head(4)\nfew\nfew.plot(x: exper, y: wage).points()\n";
    let done = run_at(&host, text, 0);
    assert_eq!(done["exit_code"], 0);
    host.filter("wages", "year >= 2010", never);
    let page = |host: &Host| {
        let filtered = Shown {
            filtered: true,
            ..Shown::default()
        };
        (
            host.rows("wages", 0, 20, &filtered),
            host.rows("few", 0, 20, &Shown::default()),
            host.frame("few"),
            host.printed_at("scripts/main.zeff", text, 80),
            host.plot_svg("scripts/main.zeff", text, 4, 600.0, 400.0),
            host.plots_kept(),
            host.vars("scripts/main.zeff", text),
        )
    };
    let before = page(&host);
    assert!(before.0.contains("\"kept\": "), "{}", before.0);
    assert!(before.2.is_some());
    assert!(before.4.contains("<svg"), "{}", before.4);
    assert_eq!(before.5.len(), 1);
    for call in [
        "import(\"data/plain.csv\")",
        "import(\"data/plain.csv\", delim: \";\", header: false)",
        "import(\"data/none.csv\")",
    ] {
        host.preview("scripts/main.zeff", call, 8, "", "");
    }
    assert_eq!(page(&host), before);
    // The frame the preview read is no frame of the page.
    let none: Value =
        serde_json::from_str(&host.rows("zemp_import_preview", 0, 5, &Shown::default())).unwrap();
    assert_eq!(none["type"], "error");
    // A preview before any run reads the file all the same.
    let fresh = Host::new("demo");
    fresh.add_file("data/plain.csv", b"id,wage\n1,10.5\n2,NA\n");
    let read: Value = serde_json::from_str(&fresh.preview(
        "scripts/main.zeff",
        "import(\"data/plain.csv\")",
        8,
        "",
        "",
    ))
    .unwrap();
    assert_eq!(read["ok"], true);
    assert_eq!(read["total"], 2);
}

#[test]
fn a_file_the_reader_cannot_read_is_said_in_the_engines_words() {
    let host = Host::new("demo");
    host.add_file("data/empty.csv", b"");
    host.add_file("data/ragged.csv", b"a,b\n1,2\n3,4,5\n");
    host.add_file("data/latin.csv", b"name\nJos\xe9\n");
    let preview = |call: &str| -> Value {
        serde_json::from_str(&host.preview("scripts/main.zeff", call, 8, "", "")).unwrap()
    };
    for (call, code) in [
        ("import(\"data/empty.csv\")", "error[Z0605]"),
        ("import(\"data/ragged.csv\")", "error[Z0607]"),
        ("import(\"data/latin.csv\")", "error[Z0608]"),
        ("import(\"data/none.csv\")", "error[Z0715]"),
        ("import(\"data/ragged.csv\", delim: \"ab\")", "error[Z0401]"),
    ] {
        let refused = preview(call);
        assert_eq!(refused["type"], "preview");
        assert_eq!(refused["ok"], false, "{call}");
        assert_eq!(refused["total"], 0);
        assert_eq!(refused["variables"], serde_json::json!([]));
        assert_eq!(refused["rows"], serde_json::json!([]));
        let said = refused["said"].as_str().unwrap();
        assert!(said.starts_with(code), "{call}: {said}");
    }
    // The engine's help is in what it said: the next choice to try.
    let empty = preview("import(\"data/empty.csv\")");
    assert!(
        empty["said"].as_str().unwrap().contains("= help:"),
        "{empty}"
    );
    // A call of more than a line is not run.
    let two = preview("import(\"data/ragged.csv\")\nlet x = 1");
    assert_eq!(two["ok"], false);
    assert_eq!(two["said"], "error: an import is one line\n");
}

#[test]
fn an_import_preview_names_the_sheets_of_a_workbook() {
    // Release 0.5, step 20: the list the sheet is chosen from is the workbook's own.
    let host = Host::new("demo");
    for (path, bytes) in [
        (
            "data/made.xlsx",
            &include_bytes!("../../tests/workbooks/made.xlsx")[..],
        ),
        (
            "data/deaths.xls",
            &include_bytes!("../../tests/workbooks/deaths.xls")[..],
        ),
        (
            "data/book.ods",
            &include_bytes!("../../tests/workbooks/book.ods")[..],
        ),
        ("data/broken.xlsx", b"PK not a workbook"),
        ("data/pay.csv", b"id\n1\n"),
    ] {
        host.add_file(path, bytes);
    }
    let preview = |options: &str, path: &str| -> Value {
        let call = format!("import(\"{path}\"{options})");
        serde_json::from_str(&host.preview("scripts/main.zeff", &call, 8, path, "")).unwrap()
    };
    for (path, first, count) in [
        ("data/made.xlsx", "kinds", 3),
        ("data/deaths.xls", "arts", 2),
        ("data/book.ods", "Sheet1", 2),
    ] {
        let read = preview("", path);
        assert_eq!(read["ok"], true, "{read}");
        let sheets = read["sheets"].as_array().unwrap();
        assert_eq!(sheets.len(), count, "{path}");
        assert_eq!(sheets[0], first);
        // Each name of the list is one the statement takes.
        for sheet in sheets {
            let one = preview(&format!(", sheet: {sheet}"), path);
            let said = one["said"].as_str().unwrap();
            assert!(!said.contains("error[Z0101]"), "{path}, {sheet}: {said}");
            assert!(said.contains(sheet.as_str().unwrap()), "{path}: {said}");
        }
        // The list is there where the cells asked for are none, so that a choice can be mended.
        let refused = preview(", range: \"zz\"", path);
        assert_eq!(refused["ok"], false);
        assert_eq!(refused["sheets"], read["sheets"]);
    }
    // A file that is no workbook has no sheets, and neither has one nobody asked them of.
    assert_eq!(preview("", "data/pay.csv")["sheets"], serde_json::json!([]));
    assert_eq!(
        preview("", "data/broken.xlsx")["sheets"],
        serde_json::json!([])
    );
    assert_eq!(preview("", "data/broken.xlsx")["ok"], false);
    let unasked = host.preview("scripts/main.zeff", "import(\"data/made.xlsx\")", 8, "", "");
    let unasked: Value = serde_json::from_str(&unasked).unwrap();
    assert_eq!(unasked["sheets"], serde_json::json!([]));
}

#[test]
fn a_stata_files_labels_and_missing_codes_are_in_its_preview_and_in_its_variables() {
    // Release 0.5, step 21.
    let host = Host::new("demo");
    host.add_file(
        "data/survey.dta",
        include_bytes!("../../tests/data-files/haven_118.dta"),
    );
    let call = "import(\"data/survey.dta\")";
    let read: Value =
        serde_json::from_str(&host.preview("scripts/main.zeff", call, 8, "", "")).unwrap();
    assert_eq!(read["ok"], true, "{read}");
    let of = |answer: &Value, name: &str| -> Value {
        answer["variables"]
            .as_array()
            .unwrap()
            .iter()
            .find(|one| one["name"] == name)
            .unwrap()
            .clone()
    };
    let level = of(&read, "level");
    assert_eq!(level["labels"][0][1], "low", "{level}");
    assert!(
        read["variables"]
            .as_array()
            .unwrap()
            .iter()
            .any(|one| one["label"].is_string())
    );
    assert!(
        level["missingCodes"]
            .as_array()
            .is_some_and(|codes| !codes.is_empty())
    );
    // A variable that carries none of them says nothing of them.
    let whole = of(&read, "whole");
    assert!(whole.get("labels").is_none() && whole.get("missingCodes").is_none());
    // The run of the statement leaves them on the frame, where Variables reads them.
    let _ = run(&host, &format!("let survey = {call}\n"));
    let page: Value = serde_json::from_str(&host.rows("survey", 0, 8, &Shown::default())).unwrap();
    assert_eq!(of(&page, "level")["missingCodes"], level["missingCodes"]);
    assert!(of(&page, "whole").get("missingCodes").is_none());
}

#[test]
fn an_import_preview_names_what_there_is_to_choose_from_in_a_file() {
    // Release 0.5, step 22: the files of an archive, the arrays of records and the first lines.
    let host = Host::new("demo");
    for (path, bytes) in [
        (
            "data/several.zip",
            &include_bytes!("../../tests/data-files/several.zip")[..],
        ),
        (
            "data/path.json",
            &include_bytes!("../../tests/data-files/path.json")[..],
        ),
        ("data/wide.txt", "a1é\n\nb22x\n".as_bytes()),
    ] {
        assert!(host.add_file(path, bytes));
    }
    let look = |call: &str, path: &str, member: &str| -> Value {
        serde_json::from_str(&host.preview("scripts/main.zeff", call, 8, path, member)).unwrap()
    };
    let zip = look("import(\"data/several.zip\")", "data/several.zip", "");
    assert_eq!(zip["ok"], false);
    assert_eq!(zip["members"].as_array().unwrap().len(), 4);
    assert!(zip.get("lines").is_none());
    let notes = "import(\"data/several.zip\", file: \"notes.txt\")";
    let notes = look(notes, "data/several.zip", "notes.txt");
    assert!(!notes["lines"].as_array().unwrap().is_empty());
    let path = look("import(\"data/path.json\")", "data/path.json", "");
    assert_eq!(path["arrays"], serde_json::json!(["data.items"]));
    // The lines are counted in characters, and a blank one is not shown.
    let wide = look("import(\"data/wide.txt\")", "data/wide.txt", "");
    assert_eq!(wide["lines"], serde_json::json!(["a1é", "b22x"]));
    assert_eq!(wide["longest"], 4);
    // Nothing of it is there where nobody asked.
    let unasked = look("import(\"data/several.zip\")", "", "");
    assert!(unasked.get("members").is_none());
}

/// A list of paths of a run's outcome.
fn paths(outcome: &Value, member: &str) -> Vec<String> {
    outcome[member]
        .as_array()
        .unwrap()
        .iter()
        .map(|path| path.as_str().unwrap().to_string())
        .collect()
}

/// A run of the main script, recorded or not, its outcome read as JSON.
fn run_recorded(host: &Host, text: &str, asked: Asked<'_>) -> Value {
    serde_json::from_str(&host.run("scripts/main.zeff", text, &asked, never, &|_| {})).unwrap()
}

#[test]
fn a_recorded_run_leaves_its_record_and_names_its_files() {
    // Release 0.5, step 24: a run asked to be recorded leaves what `zeff run` leaves, and
    // its outcome names the files, for the interface to keep.
    let recorded = Asked {
        record: true,
        ..Asked::default()
    };
    let host = Host::new("demo");
    // 31 December 2026, 14:03:22, in microseconds.
    host.set_clock(1_798_725_802_000_000);
    let text = "let w = dataset(wages).head(5)\nprint(w.n_rows())\nw.save(\"output/five.csv\")\n";
    let first = run_recorded(&host, text, recorded);
    assert_eq!(first["exit_code"], 0, "{first}");
    let folder = ".zeff/runs/2026-12-31T14-03-22";
    assert_eq!(
        paths(&first, "recorded"),
        [
            format!("{folder}/output.json"),
            format!("{folder}/run.json")
        ]
    );
    assert_eq!(paths(&first, "let_go"), Vec::<String>::new());
    // The files a script wrote are named apart, as before.
    assert_eq!(paths(&first, "written"), ["output/five.csv"]);
    let text_of_record = String::from_utf8(host.file(&format!("{folder}/run.json")).unwrap());
    let record: Value = serde_json::from_str(text_of_record.as_ref().unwrap()).unwrap();
    assert_eq!(record["zeff_run"], 1);
    assert_eq!(record["id"], "2026-12-31T14-03-22");
    assert_eq!(record["script"], "scripts/main.zeff");
    assert_eq!(record["exit_code"], 0);
    assert_eq!(record["engine"]["version"], "0.11.0");
    assert_eq!(record["engine"]["target"], "web");
    assert!(text_of_record.unwrap().contains("\"output/five.csv\""));
    let output: Value =
        serde_json::from_slice(&host.file(&format!("{folder}/output.json")).unwrap()).unwrap();
    assert_eq!(output["run"], "2026-12-31T14-03-22");
    assert_eq!(output["statements"][1]["stdout"], "5\n");
    // Each statement has the hash of its result and the key it is known by.
    let bound = &output["statements"][0];
    assert!(bound["result"].is_string(), "{bound}");
    assert!(bound["key"].is_string(), "{bound}");
    assert!(bound["rests_on"]["identity"]["hash"].is_string(), "{bound}");

    // A whole run of the same script within the same second: the next name, and what the
    // run before it printed is let go, its record staying.
    let second = run_recorded(&host, text, recorded);
    let next = ".zeff/runs/2026-12-31T14-03-22-2";
    assert_eq!(
        paths(&second, "recorded"),
        [format!("{next}/output.json"), format!("{next}/run.json")]
    );
    assert_eq!(paths(&second, "let_go"), [format!("{folder}/output.json")]);
    assert!(host.file(&format!("{folder}/output.json")).is_none());
    assert!(host.file(&format!("{folder}/run.json")).is_some());

    // Not recorded: a run not asked to be, one made aside, and one of chosen statements.
    let before = [
        host.file(&format!("{next}/run.json")),
        host.file(&format!("{next}/output.json")),
    ];
    for asked in [
        Asked::default(),
        Asked {
            aside: true,
            ..recorded
        },
        Asked {
            only: Some(&[2]),
            ..recorded
        },
    ] {
        let none = run_recorded(&host, text, asked);
        assert_eq!(paths(&none, "recorded"), Vec::<String>::new(), "{asked:?}");
        assert_eq!(paths(&none, "let_go"), Vec::<String>::new(), "{asked:?}");
    }
    assert!(
        host.file(".zeff/runs/2026-12-31T14-03-22-3/run.json")
            .is_none()
    );
    assert_eq!(
        [
            host.file(&format!("{next}/run.json")),
            host.file(&format!("{next}/output.json"))
        ],
        before
    );

    // A run that ends with an error is recorded too, with how it ended.
    let failed = run_recorded(&host, "print(nothing_of_that_name)\n", recorded);
    assert_ne!(failed["exit_code"], 0);
    let third = ".zeff/runs/2026-12-31T14-03-22-3";
    assert_eq!(
        paths(&failed, "recorded"),
        [format!("{third}/output.json"), format!("{third}/run.json")]
    );
    // It was another text of the script: the output of the run before is let go all the same.
    assert_eq!(paths(&failed, "let_go"), [format!("{next}/output.json")]);
}

#[test]
fn a_record_given_back_is_read_as_the_last_output_and_a_run_with_no_clock_is_undated() {
    // What the interface kept of a run is put back when the project is opened again: the
    // engine then knows the run as it knew it.
    let recorded = Asked {
        record: true,
        ..Asked::default()
    };
    let host = Host::new("demo");
    let done = run_recorded(&host, "print(1 + 1)\n", recorded);
    let kept = paths(&done, "recorded");
    assert_eq!(
        kept,
        [
            ".zeff/runs/undated/output.json",
            ".zeff/runs/undated/run.json"
        ]
    );
    let again = Host::new("demo");
    for path in &kept {
        assert!(again.add_file(path, &host.file(path).unwrap()));
    }
    for path in &kept {
        assert_eq!(again.file(path), host.file(path));
    }
    // The next run there is the second of that name, and lets the first's output go.
    let next = run_recorded(&again, "print(1 + 1)\n", recorded);
    assert_eq!(
        paths(&next, "recorded"),
        [
            ".zeff/runs/undated-2/output.json",
            ".zeff/runs/undated-2/run.json"
        ]
    );
    assert_eq!(paths(&next, "let_go"), [".zeff/runs/undated/output.json"]);
}

#[test]
fn the_runs_recorded_are_listed_shown_and_compared_as_the_command_line_does() {
    // Release 0.5, step 25: Past runs reads the records as `zeff runs list`, `show` and
    // `diff` read them, and adds nothing of its own to what they say.
    let recorded = Asked {
        record: true,
        ..Asked::default()
    };
    let host = Host::new("demo");
    let none: Value = serde_json::from_str(&host.runs()).unwrap();
    assert_eq!(
        none["text"],
        "this project has no recorded run: `zeff run` records each run\n"
    );
    assert_eq!(none["list"]["runs"], serde_json::json!([]));
    assert_eq!(none["more"], serde_json::json!([]));
    let no_run: Value = serde_json::from_str(&host.run_shown("last")).unwrap();
    assert_eq!(no_run["ok"], false);
    assert_eq!(
        no_run["message"],
        "this project has no recorded run: `zeff run` records each run"
    );

    // Three runs: a script, the same script with another seed and a warning, and one that
    // ends at an error.
    host.set_clock(1_798_725_802_000_000);
    let first = "seed(1)\nlet u = dist.normal(0, 1).draw(3)\nprint(u)\n";
    let second = "seed(2)\nlet u = dist.normal(0, 1).draw(3)\nprint(u)\nwarn(\"take care\")\n";
    run_recorded(&host, first, recorded);
    host.set_clock(1_798_725_803_000_000);
    run_recorded(&host, second, recorded);
    host.set_clock(1_798_725_804_000_000);
    serde_json::from_str::<Value>(&host.run(
        "scripts/other.zeff",
        "print(nothing_of_that_name)\n",
        &recorded,
        never,
        &|_| {},
    ))
    .unwrap();

    let listed: Value = serde_json::from_str(&host.runs()).unwrap();
    assert_eq!(listed["type"], "runs");
    let text = listed["text"].as_str().unwrap();
    assert!(
        text.starts_with("3 runs of this project, the latest first\n\n"),
        "{text}"
    );
    let runs = listed["list"]["runs"].as_array().unwrap();
    let names: Vec<&str> = runs
        .iter()
        .map(|run| run["run"].as_str().unwrap())
        .collect();
    assert_eq!(
        names,
        [
            "2026-12-31T14-03-24",
            "2026-12-31T14-03-23",
            "2026-12-31T14-03-22"
        ]
    );
    assert_eq!(runs[0]["script"], "scripts/other.zeff");
    assert_eq!(runs[0]["exit_code"], 1);
    assert_eq!(runs[1]["script"], "scripts/main.zeff");
    assert_eq!(runs[1]["statements"], 4);
    // What the list says besides, in the same order: the second run gave a warning, the
    // third an error; the first run's output went when the second replaced it.
    assert_eq!(
        listed["more"],
        serde_json::json!([
            {"run": "2026-12-31T14-03-24", "began": "31 December at 14:03:24", "warnings": 0, "errors": 1, "output": true},
            {"run": "2026-12-31T14-03-23", "began": "31 December at 14:03:23", "warnings": 1, "errors": 0, "output": true},
            {"run": "2026-12-31T14-03-22", "began": "31 December at 14:03:22", "warnings": 0, "errors": 0, "output": false},
        ])
    );

    // One run, in the engine's words, with its record and what it printed.
    let shown: Value = serde_json::from_str(&host.run_shown("2026-12-31T14-03-23")).unwrap();
    assert_eq!(shown["ok"], true);
    let text = shown["text"].as_str().unwrap();
    assert!(
        text.starts_with(
            "run 2026-12-31T14-03-23 of scripts/main.zeff\n  began    31 December at 14:03:23"
        ),
        "{text}"
    );
    assert!(text.contains("\nseeds (1 seed)\n  2 from statement 1, set by the script\n"));
    assert!(text.contains("warning at line 4: take care"));
    assert_eq!(shown["record"]["id"], "2026-12-31T14-03-23");
    assert_eq!(shown["record"]["seeds"][0]["seed"], 2);
    assert!(
        shown["output"]["statements"][2]["stdout"]
            .as_str()
            .is_some_and(|printed| !printed.is_empty()),
        "{shown}"
    );
    // A run is of the text it is given, and the file is the interface's to put. With no
    // file of that text, the run comes without its script's text.
    assert_eq!(shown["script_text"], Value::Null);
    // The file put as the second run had it: its text comes with that run.
    assert!(host.add_file("scripts/main.zeff", second.as_bytes()));
    let shown: Value = serde_json::from_str(&host.run_shown("2026-12-31T14-03-23")).unwrap();
    assert_eq!(shown["script_text"], second);
    // The run before it: its record is there, what it printed is not, and the script has
    // changed since.
    assert_eq!(
        serde_json::from_str::<Value>(&host.run_shown("2026-12-31T14-03-22")).unwrap()["script_text"],
        Value::Null
    );
    let before: Value = serde_json::from_str(&host.run_shown("2026-12-31T14-03-22")).unwrap();
    assert_eq!(before["record"]["seeds"][0]["seed"], 1);
    assert_eq!(before["output"], Value::Null);
    // `last`, and the beginning of a name, as the command line takes them.
    let last: Value = serde_json::from_str(&host.run_shown("last")).unwrap();
    assert_eq!(last["run"], "2026-12-31T14-03-24");
    let missing: Value = serde_json::from_str(&host.run_shown("2025")).unwrap();
    assert_eq!(missing["ok"], false);
    assert!(missing["message"].as_str().unwrap().contains("2025"));

    // Two runs compared.
    let compared: Value =
        serde_json::from_str(&host.runs_compared("2026-12-31T14-03-22", "2026-12-31T14-03-23"))
            .unwrap();
    assert_eq!(compared["ok"], true);
    let text = compared["text"].as_str().unwrap();
    assert!(
        text.starts_with(
            "run 2026-12-31T14-03-22 against run 2026-12-31T14-03-23, both of scripts/main.zeff\n"
        ),
        "{text}"
    );
    assert!(text.contains("\nseeds\n"), "{text}");
    assert_eq!(compared["diff"]["type"], "runs_diff");
    assert_eq!(compared["diff"]["agree"], false);
    // A run is not compared with itself: the engine says why.
    let same: Value =
        serde_json::from_str(&host.runs_compared("2026-12-31T14-03-23", "2026-12-31T14-03-23"))
            .unwrap();
    assert_eq!(same["ok"], false, "{same}");
    assert_eq!(
        same["message"],
        "`2026-12-31T14-03-23` and `2026-12-31T14-03-23` name the same run, `2026-12-31T14-03-23`"
    );
    let refused: Value =
        serde_json::from_str(&host.runs_compared("2026-12-31T14-03-23", "nothing")).unwrap();
    assert_eq!(refused["ok"], false);
    assert!(refused["message"].as_str().unwrap().contains("nothing"));
}

#[test]
fn the_last_output_of_a_script_is_given_with_the_text_that_ran_and_when_it_ran() {
    // Release 0.5, step 26 (#179): a script's page is laid out again from the record of its
    // last run when the project is opened, and nothing is run for it.
    let recorded = Asked {
        record: true,
        ..Asked::default()
    };
    let host = Host::new("demo");
    let none: Value = serde_json::from_str(&host.last_output("scripts/main.zeff", None)).unwrap();
    assert_eq!(
        none,
        serde_json::json!({"type": "lastOutput", "last": null, "began": {}, "script_text": null})
    );

    host.set_clock(1_798_725_802_000_000);
    let text = "let two = 1 + 1\nprint(two)\nwarn(\"take care\")\n";
    assert!(host.add_file("scripts/main.zeff", text.as_bytes()));
    run_recorded(&host, text, recorded);
    let last: Value = serde_json::from_str(&host.last_output("scripts/main.zeff", None)).unwrap();
    assert_eq!(last["type"], "lastOutput");
    assert_eq!(last["last"]["type"], "last_run");
    assert_eq!(last["last"]["run"], "2026-12-31T14-03-22");
    assert_eq!(last["last"]["exit_code"], 0);
    assert_eq!(
        last["began"],
        serde_json::json!({"2026-12-31T14-03-22": "31 December at 14:03:22"})
    );
    // The file is as it ran: its text comes with the output.
    assert_eq!(last["script_text"], text);
    let statements = last["last"]["statements"].as_array().unwrap();
    assert_eq!(statements.len(), 3);
    assert_eq!(statements[0]["name"], "two");
    assert_eq!(statements[0]["line"], 1);
    assert_eq!(statements[1]["stdout"], "2\n");
    assert_eq!(statements[1]["run"], "2026-12-31T14-03-22");
    assert_eq!(statements[2]["stderr"], "warning: take care (line 3)\n");

    // The script edited since, as it is when a project was closed after an edit: the file
    // is no longer what ran, and the text the interface kept of the run is taken.
    let edited = "let two = 1 + 2\nprint(two)\nwarn(\"take care\")\n";
    assert!(host.add_file("scripts/main.zeff", edited.as_bytes()));
    let after: Value =
        serde_json::from_str(&host.last_output("scripts/main.zeff", Some(text))).unwrap();
    assert_eq!(after["script_text"], text);
    assert_eq!(after["last"], last["last"]);
    // A kept text that is not what ran is not taken for it, and with none there is none.
    for kept in [Some(edited), Some("print(3)\n"), None] {
        let without: Value =
            serde_json::from_str(&host.last_output("scripts/main.zeff", kept)).unwrap();
        assert_eq!(without["script_text"], Value::Null, "{kept:?}");
        assert_eq!(without["last"]["run"], "2026-12-31T14-03-22");
    }
    // Another script of the project has no run.
    let other: Value = serde_json::from_str(&host.last_output("scripts/other.zeff", None)).unwrap();
    assert_eq!(other["last"], Value::Null);
    // A year on, the day is said with its year.
    host.set_clock(1_798_725_802_000_000 + 366 * 86_400 * 1_000_000);
    let later: Value = serde_json::from_str(&host.last_output("scripts/main.zeff", None)).unwrap();
    assert_eq!(
        later["began"]["2026-12-31T14-03-22"],
        "31 December 2026 at 14:03:22"
    );
}

/// Each statement of a run's outcome, by its line: whether its result came from the cache.
fn cached(done: &Value) -> Vec<(u64, bool)> {
    done["statements"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| (one["line"].as_u64().unwrap(), one["cached"] == true))
        .collect()
}

/// A project with a small file of pay, in a host that keeps every result it can.
fn keeping_host() -> Host {
    let host = Host::new("demo");
    host.set_clock(1_798_725_802_000_000);
    // With a fixed clock nothing takes any time, and the engine keeps only what took a
    // hundredth of a second: from nothing, every result the cache can hold is kept.
    host.keep_results_from(Some(0));
    assert!(host.add_file(
        "data/pay.csv",
        b"id,pay,years\n1,23.5,2\n2,19,1\n3,31.25,6\n4,27,4\n5,22,3\n"
    ));
    host
}

#[test]
fn a_second_run_reads_each_binding_that_printed_nothing_from_the_cache() {
    // Release 0.5, step 27 (#424): a run in an interface reads from the cache each binding
    // that printed nothing, and runs again each statement that prints or draws.
    let host = keeping_host();
    let text = "let pay = import(\"data/pay.csv\")\n\
                let fit = pay.reg(pay ~ years)\n\
                print(fit)\n\
                let high = pay.where(pay > 20)\n\
                print(high.n_rows())\n\
                pay.scatter(years, pay)\n";
    let first = run_recorded(&host, text, Asked::default());
    assert_eq!(first["exit_code"], 0, "{first}");
    assert_eq!(
        cached(&first),
        [
            (1, false),
            (2, false),
            (3, false),
            (4, false),
            (5, false),
            (6, false)
        ]
    );
    let second = run_recorded(&host, text, Asked::default());
    assert_eq!(
        cached(&second),
        [
            (1, true),
            (2, true),
            (3, false),
            (4, true),
            (5, false),
            (6, false)
        ]
    );
    // What the second run prints, lists and draws is what the first did, to the byte: the
    // outcome is the same but for where each result came from, and for the memory a frame
    // is counted at, which is more for one read back than for one computed.
    let plain = |done: &Value| {
        let mut done = done.clone();
        for one in done["statements"].as_array_mut().unwrap() {
            let one = one.as_object_mut().unwrap();
            one.remove("cached");
            one.remove("memory");
        }
        done.to_string()
    };
    assert_eq!(first["statements"][0]["memory"]["own"], 408);
    assert_eq!(second["statements"][0]["memory"]["own"], 9822);
    assert_eq!(plain(&first), plain(&second));
    assert_eq!(second["frames"].as_array().unwrap().len(), 2);
    assert_eq!(second["plots"].as_array().unwrap().len(), 1);
    // The frame read from the cache is the frame: the viewer shows its rows.
    let rows: Value = serde_json::from_str(&host.rows("high", 0, 10, &Shown::default())).unwrap();
    assert_eq!(rows["total"], 4, "{rows}");

    // A run asked to be fresh reads nothing kept, and keeps what it computes.
    let fresh = run_recorded(
        &host,
        text,
        Asked {
            fresh: true,
            ..Asked::default()
        },
    );
    assert!(cached(&fresh).iter().all(|(_, cached)| !cached), "{fresh}");
    assert_eq!(plain(&first), plain(&fresh));
    let after = run_recorded(&host, text, Asked::default());
    assert_eq!(cached(&after), cached(&second));
}

#[test]
fn a_changed_statement_file_or_seed_is_computed_again_with_all_that_rests_on_it() {
    let host = keeping_host();
    let text = "let pay = import(\"data/pay.csv\")\n\
                let fit = pay.reg(pay ~ years)\n\
                let high = pay.where(pay > 20)\n\
                seed(1)\n\
                let u = dist.normal(0, 1).draw(3)\n\
                let n = high.n_rows()\n\
                print(fit)\n";
    let first = run_recorded(&host, text, Asked::default());
    assert_eq!(first["exit_code"], 0, "{first}");
    let again = run_recorded(&host, text, Asked::default());
    let from_cache = |done: &Value| -> Vec<u64> {
        cached(done)
            .into_iter()
            .filter(|(_, cached)| *cached)
            .map(|(line, _)| line)
            .collect()
    };
    assert_eq!(from_cache(&again), [1, 2, 3, 5, 6], "{again}");

    // A statement edited: it is computed, with what reads it; the rest is read.
    let edited = text.replace("pay > 20", "pay > 25");
    let after = run_recorded(&host, &edited, Asked::default());
    assert_eq!(from_cache(&after), [1, 2, 5], "{after}");
    // Its count is another, so `n` was computed, and is read the next time.
    assert_eq!(
        from_cache(&run_recorded(&host, &edited, Asked::default())),
        [1, 2, 3, 5, 6]
    );

    // The file changed: everything that rests on it is computed again.
    assert!(host.add_file(
        "data/pay.csv",
        b"id,pay,years\n1,23.5,2\n2,19,1\n3,31.25,6\n4,27,4\n5,28,3\n"
    ));
    let after = run_recorded(&host, text, Asked::default());
    assert_eq!(from_cache(&after), [5], "{after}");
    let printed = after["stdout"].as_str().unwrap();
    assert_ne!(printed, first["stdout"].as_str().unwrap());
    // And what it printed is what a host that never kept anything prints of the new file.
    let plain = Host::new("demo");
    plain.set_clock(1_798_725_802_000_000);
    assert!(plain.add_file(
        "data/pay.csv",
        b"id,pay,years\n1,23.5,2\n2,19,1\n3,31.25,6\n4,27,4\n5,28,3\n"
    ));
    let alone = run_recorded(
        &plain,
        text,
        Asked {
            fresh: true,
            ..Asked::default()
        },
    );
    assert_eq!(printed, alone["stdout"].as_str().unwrap());

    // Another seed: the draw is made again, and nothing else. One result is kept of a
    // statement, so the draw of the seed before is not there to go back to.
    assert_eq!(
        from_cache(&run_recorded(&host, text, Asked::default())),
        [1, 2, 3, 5, 6]
    );
    let seeded = text.replace("seed(1)", "seed(2)");
    let after = run_recorded(&host, &seeded, Asked::default());
    assert_eq!(from_cache(&after), [1, 2, 3, 6], "{after}");
    let back = run_recorded(&host, text, Asked::default());
    assert_eq!(from_cache(&back), [1, 2, 3, 6], "{back}");
}

#[test]
fn a_statement_run_alone_reads_what_it_needs_from_the_cache() {
    let host = keeping_host();
    let text = "let pay = import(\"data/pay.csv\")\n\
                let fit = pay.reg(pay ~ years)\n\
                let high = pay.where(pay > 20)\n\
                print(high.n_rows())\n";
    run_recorded(&host, text, Asked::default());
    let lines = [1, 3, 4];
    let part = run_recorded(
        &host,
        text,
        Asked {
            only: Some(&lines),
            ..Asked::default()
        },
    );
    assert_eq!(part["exit_code"], 0, "{part}");
    assert_eq!(cached(&part), [(1, true), (3, true), (4, false)]);
    assert_eq!(part["stdout"], "4\n");
}

#[test]
fn the_engine_says_which_results_still_stand_and_why_the_others_do_not() {
    // Release 0.5, step 27 (#175, C3): the stale marks are the engine's answer, asked of the
    // script as it stands against its last recorded output.
    let recorded = Asked {
        record: true,
        width: 96,
        ..Asked::default()
    };
    let host = keeping_host();
    let text = "let pay = import(\"data/pay.csv\")\n\
                let fit = pay.reg(pay ~ years)\n\
                let high = pay.where(pay > 20)\n\
                print(high.n_rows())\n\
                print(fit)\n";
    assert!(host.add_file("scripts/main.zeff", text.as_bytes()));
    let asked = |text: &str, width: usize| -> Value {
        serde_json::from_str(&host.standing("scripts/main.zeff", text, None, width)).unwrap()
    };
    // Before any run nothing was run.
    let none = asked(text, 96);
    assert_eq!(none["checked"], true);
    assert_eq!(none["run"], Value::Null);
    assert_eq!(none["statements"][0]["reasons"][0]["what"], "not_run");

    let done = run_recorded(&host, text, recorded);
    assert_eq!(done["exit_code"], 0, "{done}");
    let stands = |told: &Value| -> Vec<bool> {
        told["statements"]
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["stands"] == true)
            .collect()
    };
    let whats = |told: &Value, at: usize| -> Vec<String> {
        told["statements"][at]["reasons"]
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["what"].as_str().unwrap().to_string())
            .collect()
    };
    let same = asked(text, 96);
    assert_eq!(same["run"], "2026-12-31T14-03-22");
    assert_eq!(stands(&same), [true, true, true, true, true]);
    assert_eq!(same["statements"][2]["was"]["index"], 3);
    assert_eq!(same["statements"][2]["was"]["run"], "2026-12-31T14-03-22");
    // A binding that printed nothing would be read from the cache, and a print run again.
    assert_eq!(same["statements"][1]["kept"], true);
    assert_eq!(same["statements"][4]["kept"], false);

    // A statement edited: it and what reads it do not stand, each with its reason; what
    // does not rest on it stands, though it lies below.
    let edited = text.replace("pay > 20", "pay > 25");
    let told = asked(&edited, 96);
    assert_eq!(stands(&told), [true, true, false, false, true]);
    assert_eq!(whats(&told, 2), ["statement"]);
    assert_eq!(whats(&told, 3), ["reads"]);
    assert_eq!(told["statements"][3]["reasons"][0]["name"], "high");
    assert_eq!(told["statements"][3]["reasons"][0]["line"], 3);
    // A line put in above moves the statements and changes none.
    let moved = format!("// a note\n{text}");
    let told = asked(&moved, 96);
    assert_eq!(stands(&told), [true, true, true, true, true]);
    assert_eq!(told["statements"][0]["line"], 2);
    assert_eq!(told["statements"][0]["was"]["index"], 1);

    // The file changed, the script as it was: what read it does not stand.
    assert!(host.add_file(
        "data/pay.csv",
        b"id,pay,years\n1,23.5,2\n2,19,1\n3,31.25,6\n4,27,4\n5,28,3\n"
    ));
    let told = asked(text, 96);
    assert_eq!(stands(&told), [false, false, false, false, false]);
    assert_eq!(whats(&told, 0), ["file"]);
    assert_eq!(told["statements"][0]["reasons"][0]["path"], "data/pay.csv");
    assert_eq!(whats(&told, 1), ["reads"]);

    // Asked at another width than the run was printed at, the way the run was asked for is
    // another: so the interface asks at the width of the run it shows.
    assert!(host.add_file(
        "data/pay.csv",
        b"id,pay,years\n1,23.5,2\n2,19,1\n3,31.25,6\n4,27,4\n5,22,3\n"
    ));
    assert_eq!(stands(&asked(text, 96)), [true, true, true, true, true]);
    let other = asked(text, 80);
    assert_eq!(stands(&other), [false, false, false, false, false]);
    assert_eq!(whats(&other, 0), ["setting"]);

    // A text that does not check has no answer.
    let broken = asked("let = 3\n", 96);
    assert_eq!(broken["checked"], false);
    assert_eq!(broken["statements"].as_array().unwrap().len(), 0);
}

#[test]
fn the_build_is_named_by_the_commit_of_the_engine_the_worker_is_built_from() {
    let manifest = include_str!("../Cargo.toml");
    let pin = format!("rev = \"{}\"", zemp_worker::ENGINE_COMMIT);
    let pinned = manifest
        .lines()
        .filter(|line| line.starts_with("zeff-") && line.contains("rev = "))
        .count();
    assert!(pinned >= 8, "{pinned}");
    for line in manifest.lines().filter(|line| line.contains("rev = ")) {
        assert!(line.contains(&pin), "{line}");
    }
}

#[test]
fn the_cache_is_held_to_its_room_the_least_recently_used_going_first() {
    // The room is the project's own `cache`, or an eighth of the memory budget (the figures
    // are tested beside the host, in `src/lib.rs`). What a run used is never let go by that
    // run; what an earlier run alone used goes first.
    let first = "let a = dataset(wages).head(400)\nlet b = a.where(wage > 10)\nprint(b.n_rows())\n";
    let second =
        "let c = dataset(wages).head(300)\nlet d = c.where(wage > 12)\nprint(d.n_rows())\n";
    let from_cache = |done: &Value| cached(done).iter().filter(|(_, cached)| *cached).count();
    // With the room a browser gives, both scripts' results stay.
    let roomy = keeping_host();
    run_recorded(&roomy, first, Asked::default());
    run_recorded(&roomy, second, Asked::default());
    assert_eq!(
        from_cache(&run_recorded(&roomy, first, Asked::default())),
        2
    );
    assert_eq!(
        from_cache(&run_recorded(&roomy, second, Asked::default())),
        2
    );
    // With room for less than one script's results, a run lets go what the run before kept.
    let tight = keeping_host();
    assert!(tight.add_file(
        "zeff.toml",
        format!(
            "[project]\nname = \"demo\"\nzeff = \"{}\"\nedition = \"preview\"\ncache = \"2KB\"\n",
            engine_version()
        )
        .as_bytes()
    ));
    run_recorded(&tight, first, Asked::default());
    assert_eq!(
        from_cache(&run_recorded(&tight, first, Asked::default())),
        2
    );
    run_recorded(&tight, second, Asked::default());
    assert_eq!(
        from_cache(&run_recorded(&tight, first, Asked::default())),
        0
    );
}

#[test]
fn a_frame_bound_inside_a_function_is_not_listed_among_the_frames_of_a_run() {
    // The engine gives it where the call was computed and not where its result was read
    // from the cache; no statement after the script can name it. So a first run and a
    // second list the same frames: those the statements of the script bind.
    let host = keeping_host();
    let text = "fn top(data: Frame, k: Int) -> Int {\n    let inner = data.head(k)\n    inner.n_rows()\n}\n\
                let pay = import(\"data/pay.csv\")\n\
                let n = top(pay, 3)\n\
                print(n)\n";
    let names = |done: &Value| -> Vec<String> {
        done["frames"]
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["name"].as_str().unwrap().to_string())
            .collect()
    };
    let first = run_recorded(&host, text, Asked::default());
    assert_eq!(first["exit_code"], 0, "{first}");
    assert_eq!(first["stdout"], "3\n");
    assert_eq!(names(&first), ["pay"]);
    let second = run_recorded(&host, text, Asked::default());
    assert!(
        cached(&second).iter().any(|(_, cached)| *cached),
        "{second}"
    );
    assert_eq!(names(&second), ["pay"]);
    // The viewer has the script's frame, and none of that name inside the function.
    let rows: Value = serde_json::from_str(&host.rows("pay", 0, 10, &Shown::default())).unwrap();
    assert_eq!(rows["total"], 5, "{rows}");
    let inner: Value = serde_json::from_str(&host.rows("inner", 0, 10, &Shown::default())).unwrap();
    assert_ne!(inner["total"], 3, "{inner}");
}

/// The first cell of each row of a frame as the viewer shows it, filtered or not.
fn first_cells(host: &Host, name: &str, filtered: bool) -> Vec<String> {
    let shown = Shown {
        filtered,
        ..Shown::default()
    };
    every_row(host, name, &shown)
        .1
        .iter()
        .map(|row| row[0].as_str().unwrap().to_string())
        .collect()
}

#[test]
fn a_filter_keeps_rows_of_the_frame_the_run_left_and_draws_nothing_again() {
    // Release 0.5, step 28 (Zemp Desktop's point 15, case a): a script that draws at random
    // and sets no seed. Until this step a filter ran the script again, which drew again,
    // and the viewer showed rows of another draw under the run's heading.
    let host = Host::new("demo");
    let text = "let d = frame(x = dist.normal(0, 1).draw(400))\nprint(d.n_rows())\n";
    let done = run_at(&host, text, 0);
    assert_eq!(done["exit_code"], 0, "{done}");
    let drawn = first_cells(&host, "d", false);
    assert_eq!(drawn.len(), 400);
    let positive: Vec<String> = drawn
        .iter()
        .filter(|cell| cell.parse::<f64>().unwrap() > 0.0)
        .cloned()
        .collect();
    assert!(
        positive.len() > 100 && positive.len() < 300,
        "{}",
        positive.len()
    );
    for _ in 0..3 {
        let kept: Value = serde_json::from_str(&host.filter("d", "x > 0", never)).unwrap();
        assert_eq!(kept["ok"], true, "{kept}");
        assert_eq!(kept["stopped"], false);
        assert_eq!(kept["rows"].as_u64().unwrap() as usize, positive.len());
        // The rows kept are the run's own, in its order.
        assert_eq!(first_cells(&host, "d", true), positive);
    }
    // And a second run of the script does draw again: the test would pass for no reason
    // if the engine gave the same numbers each time.
    run_at(&host, text, 0);
    assert_ne!(first_cells(&host, "d", false), drawn);
}

#[test]
fn a_filtered_frame_has_all_that_its_frame_has_but_the_rows_left_out() {
    // The kept frame goes to the filter as an Arrow file of a scratch project and comes
    // back from it (release 0.5, step 28). What a frame has beside its cells must make the
    // journey too: each variable's kind and scale, its label and value labels, the order of
    // an ordered category, a contrast, the panel. A condition true of every row leaves the
    // frame whole, so the page of the filtered view is the page of the frame, to the letter.
    let host = Host::new("demo");
    let index: Value = serde_json::from_str(&help_index()).unwrap();
    let shipped: Vec<String> = index["datasets"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| one["name"].as_str().unwrap().to_string())
        .collect();
    assert!(shipped.len() >= 5, "{shipped:?}");
    let mut text = String::from(
        "let dressed = dataset(wages).add(industry2 = category(industry, contrast: sum), edu = category(educ.to(Str), ordered: true)).label(female, [0 => \"male\", 1 => \"female\"]).label(wage, \"Hourly wage\").panel(unit: worker, time: year)\n",
    );
    for (at, name) in shipped.iter().enumerate() {
        text.push_str(&format!("let s{at} = dataset({name})\n"));
    }
    let done = run_at(&host, &text, 0);
    assert_eq!(done["exit_code"], 0, "{done}");
    let frames: Vec<String> = done["frames"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| one["name"].as_str().unwrap().to_string())
        .collect();
    assert_eq!(frames.len(), shipped.len() + 1, "{frames:?}");
    // The distribution drawn in each header is of the rows shown, and is made for the
    // filtered view apart: it is the one member left out of the comparison.
    let bare = |mut page: Value| -> Value {
        for variable in page["variables"].as_array_mut().unwrap() {
            variable.as_object_mut().unwrap().remove("bars");
        }
        page.as_object_mut().unwrap().remove("kept");
        page
    };
    for frame in &frames {
        let whole: Value =
            serde_json::from_str(&host.rows(frame, 0, 60, &Shown::default())).unwrap();
        assert_eq!(whole["type"], "rows", "{frame}: {whole}");
        let first = whole["variables"][0]["name"].as_str().unwrap().to_string();
        let condition = format!("is_missing({first}) || !is_missing({first})");
        let kept: Value = serde_json::from_str(&host.filter(frame, &condition, never)).unwrap();
        assert_eq!(kept["ok"], true, "{frame}: {kept}");
        assert_eq!(kept["rows"], whole["total"], "{frame}");
        let shown = Shown {
            filtered: true,
            ..Shown::default()
        };
        let filtered: Value = serde_json::from_str(&host.rows(frame, 0, 60, &shown)).unwrap();
        // The test has something to lose: the dressed frame's page does say its label, its
        // value labels and its panel.
        if frame == "dressed" {
            let said = filtered.to_string();
            for word in ["Hourly wage", "female", "worker"] {
                assert!(said.contains(word), "{word}: {said}");
            }
        }
        assert_eq!(bare(filtered), bare(whole), "{frame}");
    }
}

#[test]
fn a_filter_reads_neither_the_clock_nor_a_file_again() {
    // Cases of the same point: a script that reads the clock, and one whose data file has
    // changed since the run. The rows are those the run read.
    let host = Host::new("demo");
    host.read_clock_from(ticking);
    assert!(host.add_file("data/pay.csv", b"id,pay\n1,10\n2,20\n3,30\n"));
    let text = "let pay = import(\"data/pay.csv\").add(at = now())\nprint(pay.n_rows())\n";
    let done = run_at(&host, text, 0);
    assert_eq!(done["exit_code"], 0, "{done}");
    let (_, ran) = every_row(&host, "pay", &Shown::default());
    assert_eq!(ran.len(), 3);
    // The file gains a row, and the clock goes on.
    assert!(host.add_file("data/pay.csv", b"id,pay\n1,10\n2,20\n3,30\n4,40\n"));
    let kept: Value = serde_json::from_str(&host.filter("pay", "pay >= 20", never)).unwrap();
    assert_eq!(kept["ok"], true, "{kept}");
    assert_eq!(kept["rows"], 2);
    let shown = Shown {
        filtered: true,
        ..Shown::default()
    };
    let (_, viewed) = every_row(&host, "pay", &shown);
    // Each row kept is a row of the run, with the time the run read.
    assert_eq!(viewed, ran[1..].to_vec());
    // The filter left the reader's project as it was: nothing written, and no file of its own.
    assert_eq!(host.file("data/1.arrow"), None);
    assert_eq!(host.file("scripts/rows.zeff"), None);
}

#[test]
fn a_condition_sees_the_other_frames_of_the_run_and_the_projects_functions_and_no_other_value() {
    let host = Host::new("demo");
    assert!(host.add_file(
        "functions/half.zeff",
        b"/// Half of a number.\n///\n/// Divides the number by two.\n///\n/// x: The number.\n/// returns: Its half.\n///\n/// > half(3.0)\n/// 1.5\nfn half(x: Float) -> Float {\n    x / 2.0\n}\n"
    ));
    let text = "use functions::half\n\
                let a = frame(id = [1.0, 2.0, 3.0, 4.0])\n\
                let b = frame(id = [7.0, 8.0])\n\
                let cut = 3.0\n\
                print(a.where(id > half(cut * 2.0)).n_rows())\n";
    let done = run_at(&host, text, 0);
    assert_eq!(done["exit_code"], 0, "{done}");
    assert_eq!(done["stdout"], "1\n");
    // Another frame of the run, by its name.
    let by_frame: Value =
        serde_json::from_str(&host.filter("a", "id > b.n_rows()", never)).unwrap();
    assert_eq!(by_frame["ok"], true, "{by_frame}");
    assert_eq!(by_frame["rows"], 2);
    assert_eq!(first_cells(&host, "a", true), ["3", "4"]);
    // A function of the project's own, which the script brought in.
    let by_function: Value =
        serde_json::from_str(&host.filter("a", "id > half(3.0)", never)).unwrap();
    assert_eq!(by_function["ok"], true, "{by_function}");
    assert_eq!(by_function["rows"], 3);
    // A number the script bound is not a frame, and the run's frames are all the engine
    // gives: the engine says the name is not known, and every row stays.
    let by_number: Value = serde_json::from_str(&host.filter("a", "id > cut", never)).unwrap();
    assert_eq!(by_number["ok"], false, "{by_number}");
    assert!(
        by_number["said"].as_str().unwrap().starts_with("error")
            && by_number["said"].as_str().unwrap().contains("cut"),
        "{by_number}"
    );
}

fn always() -> bool {
    true
}

#[test]
fn a_filter_that_is_cancelled_says_so_and_leaves_the_filter_before_it() {
    let host = Host::new("demo");
    run_at(&host, "let wages = dataset(wages)\n", 0);
    let kept: Value = serde_json::from_str(&host.filter("wages", "exper > 30", never)).unwrap();
    assert_eq!(kept["ok"], true, "{kept}");
    let before = first_cells(&host, "wages", true).len();
    let stopped: Value = serde_json::from_str(&host.filter("wages", "exper > 10", always)).unwrap();
    assert_eq!(stopped["ok"], false, "{stopped}");
    assert_eq!(stopped["stopped"], true);
    assert_eq!(stopped["said"], "");
    // The rows kept before are still the viewer's.
    assert_eq!(first_cells(&host, "wages", true).len(), before);
    assert_eq!(kept["rows"].as_u64().unwrap() as usize, before);
}

#[test]
fn the_last_runs_frames_are_let_go_when_the_next_run_begins() {
    // Release 0.5, step 28 (Zemp Desktop's point 16). Until then the host kept them until
    // the next run had ended, so two runs' worth was held at the peak.
    let host = Host::new("demo");
    let text = "let w = dataset(wages)\nprint(w.n_rows())\n";
    run_at(&host, text, 0);
    assert!(host.frame("w").is_some());
    assert!(
        serde_json::from_str::<Value>(&host.filter("w", "year >= 2010", never)).unwrap()["ok"]
            == true
    );
    // What the host holds of the last run, each time the engine tells of the next.
    let held = std::cell::RefCell::new(Vec::new());
    let done = host.run("scripts/main.zeff", text, &Asked::default(), never, &|_| {
        held.borrow_mut().push(host.frame("w").is_some())
    });
    let done: Value = serde_json::from_str(&done).unwrap();
    assert_eq!(done["exit_code"], 0, "{done}");
    assert!(!held.borrow().is_empty());
    assert!(held.borrow().iter().all(|there| !there), "{held:?}");
    // When it has ended, its own frames are there.
    assert!(host.frame("w").is_some());
    // A run made aside lets nothing go while it runs.
    let aside = Asked {
        aside: true,
        ..Asked::default()
    };
    let held = std::cell::RefCell::new(Vec::new());
    host.run("scripts/main.zeff", "print(1)\n", &aside, never, &|_| {
        held.borrow_mut().push(host.frame("w").is_some())
    });
    assert!(!held.borrow().is_empty());
    assert!(held.borrow().iter().all(|there| *there), "{held:?}");
}

#[test]
fn a_project_file_that_cannot_be_read_is_said_as_the_command_line_says_it() {
    // Release 0.5, step 28 (Zemp Desktop's point 14). Each file of `tests/manifests/` with
    // what the released command line wrote of it (`zeff run` in a folder that held it) and
    // the exit code it ended with.
    for (kind, exit_code, code) in [
        ("empty", 1, "Z0713"),
        ("not-toml", 1, "Z0712"),
        ("edition", 4, "Z0706"),
        ("memory", 1, "Z0713"),
        ("several", 4, "Z0713"),
    ] {
        let host = Host::new("demo");
        run_at(&host, "let w = dataset(wages).head(5)\n", 0);
        assert!(host.add_file(
            "zeff.toml",
            read(&format!("tests/manifests/{kind}.toml")).as_bytes()
        ));
        let said = read(&format!("tests/manifests/{kind}.stderr"));
        assert!(
            said.starts_with(&format!("error[{code}]: ")),
            "{kind}: {said}"
        );
        // A run: what the engine says is told as it goes and is the run's, with its code.
        let told = std::cell::RefCell::new(String::new());
        let done = host.run(
            "scripts/main.zeff",
            "print(1)\n",
            &Asked::default(),
            never,
            &|json| {
                let event: Value = serde_json::from_str(json).unwrap();
                told.borrow_mut()
                    .push_str(event["stderr"].as_str().unwrap_or(""));
            },
        );
        let done: Value = serde_json::from_str(&done).unwrap();
        assert_eq!(done["exit_code"], exit_code, "{kind}: {done}");
        assert_eq!(done["stderr"].as_str().unwrap(), said, "{kind}");
        assert_eq!(*told.borrow(), said, "{kind}");
        assert_eq!(done["stdout"], "");
        // A check says the same, with the same code.
        let checked: Value =
            serde_json::from_str(&host.check("scripts/main.zeff", "print(1)\n")).unwrap();
        assert_eq!(checked["exit_code"], exit_code, "{kind}");
        assert_eq!(checked["said"].as_str().unwrap(), said, "{kind}");
        // The answers of one line give its first line.
        let first = said.lines().next().unwrap();
        let report: Value =
            serde_json::from_str(&host.report("scripts/main.zeff", "print(1)\n", "test")).unwrap();
        assert_eq!(report["ok"], false);
        assert_eq!(report["message"], first, "{kind}");
        let vars: Value =
            serde_json::from_str(&host.vars("scripts/main.zeff", "let a = 1\n")).unwrap();
        assert_eq!(vars["said"].as_str().unwrap(), said, "{kind}");
    }
    // A file that is there and is no text: the command line's sentence, the file by its name.
    let host = Host::new("demo");
    assert!(host.add_file("zeff.toml", b"[project]\nname = \"caf\xe9\"\n"));
    let done = run_at(&host, "print(1)\n", 0);
    assert_eq!(done["exit_code"], 1, "{done}");
    let said = done["stderr"].as_str().unwrap();
    assert!(said.starts_with("error: cannot read zeff.toml: "), "{said}");
    assert!(said.ends_with('\n') && said.lines().count() == 1, "{said}");
}

/// A replication package is unpacked as `zeff verify` unpacks it (release 0.5, step 30; open
/// decision #117): its first page, its project file, its scripts and data, and of the engine's
/// own folder the data manifest and the record of each run, each by its name in the package.
/// What is no package is refused in the engine's sentence, with the name it was shown under.
#[test]
fn a_package_is_unpacked_to_the_files_verify_unpacks() {
    let star = include_bytes!("../../tests/packages/study-star.zip");
    let files = zemp_worker::package_files(star, "star.zip").unwrap();
    let names: Vec<&str> = files.iter().map(|(name, _)| name.as_str()).collect();
    assert_eq!(
        names,
        [
            ".zeff/data.json",
            ".zeff/runs/2026-12-31T20-30-11-2/run.json",
            ".zeff/runs/2026-12-31T20-30-11-3/run.json",
            ".zeff/runs/2026-12-31T20-30-11/run.json",
            ".zeff/runs/2026-12-31T20-30-12/run.json",
            "REPLICATION.md",
            "data/pupils.csv",
            "data/years.csv",
            "scripts/1_the_experiment.zeff",
            "scripts/2_the_scores.zeff",
            "scripts/3_class_size.zeff",
            "scripts/4_afterwards.zeff",
            "zeff.toml",
        ]
    );
    let of = |name: &str| &files.iter().find(|(held, _)| held == name).unwrap().1;
    assert_eq!(of("data/pupils.csv").len(), 196_831);
    assert_eq!(of("data/years.csv").len(), 1_305_995);
    assert!(of("REPLICATION.md").starts_with(b"# Replication package of `star`\n"));
    // What is no zip, and a zip cut short, are refused, and the sentence names what was shown.
    for wrong in [&b"not a zip"[..], &star[..star.len() / 2]] {
        let said = zemp_worker::package_files(wrong, "star.zip").unwrap_err();
        assert!(said.contains("star.zip"), "{said}");
    }
}

/// A host with the files of a package, as the interface gives them to the engine.
fn host_of_package(archive: &[u8]) -> (Host, Vec<String>) {
    let host = Host::new("package");
    let mut authors = Vec::new();
    for (name, bytes) in zemp_worker::package_files(archive, "package.zip").unwrap() {
        if let Some(run) = name
            .strip_prefix(".zeff/runs/")
            .and_then(|rest| rest.strip_suffix("/run.json"))
        {
            authors.push(run.to_string());
        }
        assert!(host.add_file(&name, &bytes), "{name}");
    }
    (host, authors)
}

/// **Verify** (release 0.5, step 31; open decision #117): the scripts of a package are run
/// again from nothing and compared with their author's records, and the answer is what
/// `zeff verify` prints, kept from the released command line in `tests/packages/verified/`.
/// A package pinned to another engine is not run, and the answer names both engines.
#[test]
fn a_package_is_verified_as_zeff_verify_verifies_it() {
    let kept = |name: &str| -> Value {
        serde_json::from_str(&read(&format!("tests/packages/verified/{name}.json"))).unwrap()
    };
    for (name, archive) in [
        (
            "sample-panel",
            &include_bytes!("../../tests/packages/sample-panel.zip")[..],
        ),
        (
            "panel-figure",
            &include_bytes!("../../tests/packages/more/panel-figure.zip")[..],
        ),
        (
            "panel-external",
            &include_bytes!("../../tests/packages/more/panel-external.zip")[..],
        ),
        (
            "pay",
            &include_bytes!("../../tests/packages/more/pay.zip")[..],
        ),
    ] {
        let (host, authors) = host_of_package(archive);
        let authors: Vec<&str> = authors.iter().map(String::as_str).collect();
        let said: Value =
            serde_json::from_str(&host.verify(&format!("{name}.zip"), &authors)).unwrap();
        let released = kept(name);
        assert_eq!(said["ok"], true, "{name}");
        assert_eq!(said["text"], released["stdout"], "{name}");
        assert_eq!(said["exit_code"], released["exit_code"], "{name}");
        assert_eq!(said["report"], released["json"], "{name}");
        // Nothing of the project is written by it: no run is recorded but the author's.
        let listed: Value = serde_json::from_str(&host.runs()).unwrap();
        assert_eq!(
            listed["list"]["runs"].as_array().unwrap().len(),
            authors.len(),
            "{name}"
        );
    }
    let (host, authors) =
        host_of_package(include_bytes!("../../tests/packages/more/panel-pinned.zip"));
    let authors: Vec<&str> = authors.iter().map(String::as_str).collect();
    let said: Value = serde_json::from_str(&host.verify("panel-pinned.zip", &authors)).unwrap();
    assert_eq!(said["ok"], false);
    assert_eq!(said["pinned"], "0.10.0");
    assert_eq!(said["engine"], "0.11.0");
    assert_eq!(
        said["message"],
        "`panel-pinned.zip` is pinned to Zeff 0.10.0, and this is Zeff 0.11.0."
    );
    // With no record of its author's named, there is nothing to compare with.
    let (host, _) = host_of_package(include_bytes!("../../tests/packages/sample-panel.zip"));
    let said: Value = serde_json::from_str(&host.verify("sample-panel.zip", &[])).unwrap();
    assert_eq!(said["ok"], false);
    assert_eq!(
        said["message"],
        "`sample-panel.zip` is not a replication package: it holds no record of a whole run of a script"
    );
}
