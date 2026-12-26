//! Writes the three files the engine built for the browser leaves out of its own file (open
//! decision #384, point 2; Zeff 0.11.0), each under the name the engine asks for it by, which
//! carries the engine's version and a digest of what the file holds:
//!
//! - the help file, every help page whole;
//! - the sample data file, the CSV and the Arrow file of every sample dataset;
//! - the readers' file, the engine's crate `zeff-readers` as the compiler built it for
//!   WebAssembly from the same sources, finished with the part that vouches for its bytes.
//!
//! This is a native build of the same engine with everything inside (never with the feature
//! `apart`), as the Zeff repository's own tool writes the files (`xtask browser-files`). The
//! engine built for the browser from the same sources asks for these names and takes these
//! files, and refuses any other.
//!
//! Usage: cargo run --locked --example files -- <folder> <module> <refused>
//!
//! `<folder>` is given the three files and nothing else. `<module>` is `zeff_readers.wasm` as
//! the compiler wrote it. `<refused>` is given what the tests hand the engine to be refused:
//! the same module as the readers' file of another build. One line of JSON is printed: the
//! name and the size of each file.

use std::path::Path;
use std::process::ExitCode;

fn write(folder: &Path, name: &str, bytes: &[u8]) -> Result<(), String> {
    std::fs::create_dir_all(folder)
        .and_then(|()| std::fs::write(folder.join(name), bytes))
        .map_err(|error| format!("cannot write {name} into {}: {error}", folder.display()))
}

fn made(folder: &Path, module: &Path, refused: &Path) -> Result<String, String> {
    let (Some(help), Some(data)) = (
        zeff_engine::help_file::text(),
        zeff_engine::data_file::bytes(),
    ) else {
        return Err(
            "this build keeps its help pages or its sample data apart and cannot write them"
                .to_owned(),
        );
    };
    let compiled = std::fs::read(module)
        .map_err(|error| format!("cannot read {}: {error}", module.display()))?;
    let readers = zeff_engine::readers_file::file(&compiled)
        .map_err(|why| format!("{}: {why}", module.display()))?;
    let other = zeff_engine::readers_file::file_of_another_build(&compiled)
        .map_err(|why| format!("{}: {why}", module.display()))?;
    let names = [
        zeff_engine::help_file::name(),
        zeff_engine::data_file::name(),
        zeff_engine::readers_file::name(),
    ];
    write(folder, &names[0], help.as_bytes())?;
    write(folder, &names[1], &data)?;
    write(folder, &names[2], &readers)?;
    write(refused, "zeff-readers-of-another-build.wasm", &other)?;
    // The names are the engine's own: letters, digits, dots and hyphens, which JSON writes
    // as they are.
    Ok(format!(
        "{{\"help\": {{\"name\": \"{}\", \"bytes\": {}}}, \"data\": {{\"name\": \"{}\", \"bytes\": {}}}, \"readers\": {{\"name\": \"{}\", \"bytes\": {}}}}}",
        names[0],
        help.len(),
        names[1],
        data.len(),
        names[2],
        readers.len()
    ))
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let [folder, module, refused] = args.as_slice() else {
        eprintln!("usage: cargo run --locked --example files -- <folder> <module> <refused>");
        return ExitCode::from(2);
    };
    match made(Path::new(folder), Path::new(module), Path::new(refused)) {
        Ok(line) => {
            println!("{line}");
            ExitCode::SUCCESS
        }
        Err(problem) => {
            eprintln!("error: {problem}");
            ExitCode::FAILURE
        }
    }
}
