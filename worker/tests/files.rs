//! The three files of the engine's build (open decision #384, point 2; Zeff 0.11.0), tested
//! natively on the engine built as a browser is sent it: without its full help pages, its
//! sample datasets and its large readers (the feature `apart`). The files are those the
//! worker's build wrote (`pkg/files/`, `node worker/build.mjs`), so this runs after it:
//!
//!     cargo test --locked --features apart --test files
//!
//! The engine keeps what it has been given for as long as the program lives, so the whole
//! course is one test, in order: nothing given, each wrong file refused, the three given.
//! Here the readers' file is not started (that is the worker script's, tested under Node and
//! in both browsers): once the engine has checked and taken the file, its questions are
//! answered by the same readers compiled natively, which is the code the file is made of.
#![cfg(feature = "apart")]

use serde_json::Value;
use zeff_columns::readers::Crossing;
use zemp_worker::{Asked, Host};

fn never() -> bool {
    false
}

fn run(host: &Host, text: &str) -> Value {
    let done = host.run("scripts/main.zeff", text, &Asked::default(), never, &|_| {});
    serde_json::from_str(&done).unwrap()
}

fn json(line: &str) -> Value {
    serde_json::from_str(line).unwrap()
}

/// What the worker's build wrote: a file of `pkg/`, by its path from it.
fn built(path: &str) -> Vec<u8> {
    let at = format!("{}/pkg/{path}", env!("CARGO_MANIFEST_DIR"));
    std::fs::read(&at).unwrap_or_else(|error| {
        panic!("{at}: {error}: the worker is not built: run `npm run build:worker` first")
    })
}

/// The readers, compiled natively: what the started file answers, question for question.
fn readers(question: &[u8], file: &[u8]) -> Crossing {
    Crossing::Answered(zeff_columns::readers::answer(question, file))
}

/// Whether the engine is still without each of the three: help, data, readers.
fn waiting() -> (bool, bool, bool) {
    let help = json(&zeff_web::help_file());
    let data = json(&zeff_web::data_file());
    let readers = json(&zeff_web::readers_file());
    (
        help["waiting"].as_u64().unwrap() > 0,
        data["waiting"].as_bool().unwrap(),
        readers["waiting"].as_bool().unwrap(),
    )
}

const SAVES: &str = "let pay = frame(id = [1, 2, 3], wage = [23.5, 19.0, 31.25])\n\
                     pay.save(\"output/pay.parquet\")\n\
                     let back = import(\"output/pay.parquet\")\n\
                     print(back.mean(wage))\n";

#[test]
fn the_engine_is_given_the_three_files_of_its_build_and_refuses_any_other() {
    let said: Value = serde_json::from_slice(&built("files.json")).unwrap();
    let name = |which: &str| said[which]["name"].as_str().unwrap().to_string();
    let file = |which: &str| built(&format!("files/{}", name(which)));

    // The engine asks for each file by the name the build wrote it under, which carries its
    // version and a digest of what the file holds.
    for (which, asked) in [
        ("help", zeff_web::help_file()),
        ("data", zeff_web::data_file()),
        ("readers", zeff_web::readers_file()),
    ] {
        let asked = json(&asked);
        assert_eq!(asked["name"], name(which).as_str(), "{which}");
        assert!(name(which).starts_with(&format!("zeff-{which}-0.11.0-")));
    }

    // Nothing given yet: the engine runs, and says what it is still without.
    assert_eq!(waiting(), (true, true, true));
    let host = Host::new("demo");
    assert_eq!(run(&host, "print(1 + 1)\n")["stdout"], "2\n");
    let done = run(&host, "let w = dataset(wages)\nprint(w.n_rows())\n");
    assert_eq!(done["exit_code"], 1, "{done}");
    let stderr = done["stderr"].as_str().unwrap();
    assert!(
        stderr.starts_with("error[Z0721]: the sample dataset `wages` has not arrived yet\n"),
        "{stderr}"
    );
    let done = run(&host, SAVES);
    assert_eq!(done["exit_code"], 1, "{done}");
    let stderr = done["stderr"].as_str().unwrap();
    assert!(
        stderr.starts_with("error[Z0723]: the writer of Parquet files has not arrived yet\n"),
        "{stderr}"
    );
    // A page is there from the start in what a start needs of it, and says where the rest is.
    let short = json(&host.help("reg"))["record"]["text"]
        .as_str()
        .unwrap()
        .to_string();
    assert!(short.starts_with("reg: "), "{short}");
    assert!(!short.contains("\nEXAMPLES\n"), "{short}");

    // A file that is not the build's is refused in the engine's words, and changes nothing:
    // one with a byte changed (its digest is no longer the build's), one cut short, one of
    // another kind, and the readers' file of another build.
    let refused = |line: String, words: &str| {
        let line = json(&line);
        assert_eq!(line["type"], "error", "{line}");
        let message = line["message"].as_str().unwrap();
        assert!(message.contains(words), "{message}");
    };
    let damaged = |bytes: &[u8]| {
        let mut other = bytes.to_vec();
        let middle = other.len() / 2;
        other[middle] ^= 0x01;
        other
    };
    let (help, data, module) = (file("help"), file("data"), file("readers"));
    refused(
        zeff_web::supply_help(&damaged(&help)),
        "the help file is of another build of Zeff: its page of `",
    );
    refused(
        zeff_web::supply_help(&help[..help.len() / 2]),
        "the help file is cut short in its page ",
    );
    refused(
        zeff_web::supply_help(&data),
        "this is not a help file of Zeff",
    );
    refused(
        zeff_web::supply_data(&damaged(&data)),
        "the sample data file is of another build of Zeff: its `",
    );
    refused(
        zeff_web::supply_data(&data[..data.len() / 2]),
        "the sample data file is cut short in its file ",
    );
    refused(
        zeff_web::supply_data(&help),
        "this is not a sample data file of Zeff",
    );
    refused(
        zeff_web::supply_readers(&damaged(&module), readers),
        "the readers' file is damaged",
    );
    refused(
        zeff_web::supply_readers(&module[..module.len() / 2], readers),
        "the readers' file is cut short",
    );
    refused(
        zeff_web::supply_readers(&help, readers),
        "this is not a readers' file of Zeff",
    );
    refused(
        zeff_web::supply_readers(
            &built("refused/zeff-readers-of-another-build.wasm"),
            readers,
        ),
        "the readers' file is of another build of Zeff",
    );
    assert_eq!(waiting(), (true, true, true));

    // The help file: every page whole, as the engine on a computer prints it.
    let taken = json(&zeff_web::supply_help(&help));
    assert_eq!(taken["type"], "help_file", "{taken}");
    assert_eq!(taken["waiting"], 0);
    assert_eq!(waiting(), (false, true, true));
    let whole = json(&host.help("reg"))["record"]["text"]
        .as_str()
        .unwrap()
        .to_string();
    assert!(whole.starts_with("reg: "), "{whole}");
    assert!(whole.contains("\nEXAMPLES\n"), "{whole}");
    assert!(whole.len() > short.len());

    // The sample data file: the datasets are read.
    let taken = json(&zeff_web::supply_data(&data));
    assert_eq!(taken["type"], "data_file", "{taken}");
    assert_eq!(waiting(), (false, false, true));
    let done = run(&host, "let w = dataset(wages)\nprint(w.n_rows())\n");
    assert_eq!(done["exit_code"], 0, "{done}");
    assert_eq!(done["stdout"], "18412\n");

    // The readers' file: checked and taken, and a Parquet file is then written and read back.
    let taken = json(&zeff_web::supply_readers(&module, readers));
    assert_eq!(taken["type"], "readers_file", "{taken}");
    assert_eq!(waiting(), (false, false, false));
    let done = run(&host, SAVES);
    assert_eq!(done["exit_code"], 0, "{done}");
    assert_eq!(done["stdout"], "24.58333\n");
    let written = host.file("output/pay.parquet").unwrap();
    assert_eq!(&written[..4], b"PAR1");

    // Without the file again, as where a worker script could not start it.
    assert_eq!(json(&zeff_web::forget_readers())["waiting"], true);
    assert_eq!(run(&host, SAVES)["exit_code"], 1);
}
