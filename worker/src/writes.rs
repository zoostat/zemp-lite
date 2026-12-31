//! A view of a kept plot as a script writes it (open decision #350, point 5; release 0.5,
//! step 18): what **Save** in the plot viewer adds to the plot's own statement, so that the
//! file it saves is the figure as the reader looks at it.
//!
//! The limits of a view are `scale_x(limits:)` and `scale_y(limits:)`. A scale is said once
//! in Zeff, and what is said last takes the place of what was, so the call repeats the kind,
//! the breaks and the labels the script gave the axis: they are read from the plot the
//! engine keeps, wherever in the script they were said.
//!
//! A hidden group is a `where` on the frame its marks are drawn from. A row left out changes
//! two things that the figure on the screen does not change: the axes would be fitted to the
//! rows that stay, and their colours and shapes dealt again from the first. So with a group
//! hidden the limits of each axis of numbers are written, and the colours and shapes of the
//! groups that stay wherever they would not be the same. What is drawn from all the rows (a
//! fitted line, the bins of a histogram) is worked out again from the rows that stay, as
//! #350 has it.
//!
//! The words are written here, where the engine's own values are at hand. Where in the
//! plot's statement they go is the interface's to find, which has the text
//! (`src/plots/saving.ts`).
use std::collections::BTreeSet;

use zeff_columns::{Column, Value as Cell};
use zeff_core::display::labelled_cell;
use zeff_core::value::{Aesthetic, AxisKind, Palette, Plot};
use zeff_diagnostics::json_string;
use zeff_plot::colour::NA_COLOUR;
use zeff_plot::scene::{Range, Scale, ScaleKind, Scene, layer_reads, mapping_of, scene};
use zeff_plot::shape::NA_SHAPE;
use zeff_plot::view::{View, viewed};

/// A day and a second, in the microseconds an axis of dates counts in.
const DAY: f64 = 86_400_000_000.0;
const SECOND: f64 = 1_000_000.0;

/// What a view adds to a plot's statement.
#[derive(Debug, Default, PartialEq)]
pub struct Writes {
    /// The calls to write after the plot, in order, each as `.scale_x(limits: [2, 5])`.
    pub calls: Vec<String>,
    /// The condition the rows of the plot's frame are kept by, where a hidden group is
    /// drawn from it.
    pub rows: Option<String>,
    /// The same for each layer with a frame of its own (`data:`), in the order of the script.
    pub own: Vec<Option<String>>,
    /// Whether no group is left to draw.
    pub none: bool,
    /// Whether the types of the lines that stay are not those of the figure: they are dealt
    /// from the first again, and no scale of Zeff 0.11.0 sets them.
    pub lines: bool,
}

impl Writes {
    /// As the members of a line of JSON.
    pub fn json(&self) -> String {
        let text = |one: &Option<String>| {
            one.as_deref()
                .map_or_else(|| "null".to_string(), json_string)
        };
        let calls: Vec<String> = self.calls.iter().map(|call| json_string(call)).collect();
        let own: Vec<String> = self.own.iter().map(text).collect();
        format!(
            "\"calls\": [{}], \"rows\": {}, \"own\": [{}], \"none\": {}, \"lines\": {}",
            calls.join(", "),
            text(&self.rows),
            own.join(", "),
            self.none,
            self.lines
        )
    }
}

/// What a script adds to `plot` to draw it under `view`, or why it cannot be viewed so, in
/// the engine's words.
pub fn writes(plot: &Plot, view: &View) -> Result<Writes, String> {
    let mut out = Writes::default();
    if view.is_plain() || plot.diagram.is_some() {
        return Ok(out);
    }
    let seen = viewed(plot, view)?;
    let base = scene(plot);
    let hides = !seen.scene.hidden.is_empty();
    for (aesthetic, given, set) in [
        (Aesthetic::X, view.x, seen.limits.0),
        (Aesthetic::Y, view.y, seen.limits.1),
    ] {
        // The limits the reader set are written as they are. Those the engine fitted, and
        // with a group hidden those the axis has, are written no finer than a page shows.
        let limits = match (given, set) {
            (Some(given), _) => Some(given),
            (None, Some(fitted)) => {
                scale_of(&seen.scene, aesthetic).map(|scale| neat(scale.kind, fitted))
            }
            (None, None) if hides => standing(plot, &base, aesthetic),
            (None, None) => None,
        };
        if let Some(limits) = limits {
            out.calls.push(axis_call(plot, &base, aesthetic, limits));
        }
    }
    if hides {
        hide(plot, &base, &seen.scene.hidden, &mut out);
    }
    Ok(out)
}

/// The scale of an axis, where it has one that is not of categories.
fn scale_of(scene: &Scene, aesthetic: Aesthetic) -> Option<&Scale> {
    scene
        .scale(aesthetic.name())
        .filter(|scale| scale.kind != ScaleKind::Category)
}

/// The limits an axis has with nothing asked of it, which the rows that stay might not give
/// it: none for an axis of categories, for one that each panel scales for itself, which
/// limits of a script would make one, and for one whose limits the script sets.
fn standing(plot: &Plot, base: &Scene, aesthetic: Aesthetic) -> Option<(f64, f64)> {
    let scale = scale_of(base, aesthetic)?;
    let own = base.panels.iter().any(|panel| {
        if aesthetic == Aesthetic::X {
            panel.own_x.is_some()
        } else {
            panel.own_y.is_some()
        }
    });
    let said = plot
        .axis_setting(aesthetic)
        .is_some_and(|axis| axis.limits.0.is_some() && axis.limits.1.is_some());
    (!own && !said).then(|| neat(scale.kind, scale.limits))
}

/// `value` on a grid of steps of `10 ^ power`, the next down or up unless it is on the grid
/// already, through the digits written, so that no digit of a machine number is left over.
fn on_grid(value: f64, power: i32, up: bool) -> f64 {
    let step = 10f64.powi(power);
    let at = value / step;
    let near = at.round();
    let whole = if (at - near).abs() < 1e-6 {
        near
    } else if up {
        at.ceil()
    } else {
        at.floor()
    };
    if power >= 0 {
        whole * step
    } else {
        let digits = usize::try_from(-power).unwrap_or(0);
        format!("{:.digits$}", whole * step)
            .parse()
            .unwrap_or(value)
    }
}

/// Two limits the engine worked out, written no finer than a page shows them: to a
/// two-thousandth of their distance or finer, outwards, so that no mark at the edge is cut.
/// On an axis of dates to the day, or to the second where they are less than 400 days apart.
fn neat(kind: ScaleKind, (low, high): (f64, f64)) -> (f64, f64) {
    let (lower, upper) = match kind {
        ScaleKind::Date => {
            let unit = if high - low >= 400.0 * DAY {
                DAY
            } else {
                SECOND
            };
            ((low / unit).floor() * unit, (high / unit).ceil() * unit)
        }
        ScaleKind::Log => {
            // The same share of the axis is the same share of a value, at either end.
            let share = (high.log10() - low.log10()) / 2000.0 * std::f64::consts::LN_10;
            let power = |value: f64| (value * share).log10().floor() as i32;
            (
                on_grid(low, power(low), false),
                on_grid(high, power(high), true),
            )
        }
        _ => {
            // Near 0 a square root spreads its values out, so there the steps are finer.
            let share = if kind == ScaleKind::Sqrt { 1e6 } else { 2000.0 };
            let power = ((high - low) / share).log10().floor() as i32;
            (on_grid(low, power, false), on_grid(high, power, true))
        }
    };
    let good = lower.is_finite()
        && upper.is_finite()
        && lower < upper
        && (kind != ScaleKind::Log || lower > 0.0);
    if good { (lower, upper) } else { (low, high) }
}

/// Instants as a script writes them: as days where every one is a midnight, and otherwise
/// each with its time, since a list has one type.
fn instants(all: &[f64]) -> Vec<String> {
    let timed = all.iter().any(|at| at.rem_euclid(DAY) != 0.0);
    all.iter()
        .map(|at| {
            let written = quoted(&zeff_plot::dates::shown(*at, timed));
            if timed {
                format!("datetime({written})")
            } else {
                format!("date({written})")
            }
        })
        .collect()
}

/// The call that gives an axis its limits, with what the script says of the axis beside.
fn axis_call(plot: &Plot, base: &Scene, aesthetic: Aesthetic, limits: (f64, f64)) -> String {
    let dated = scale_of(base, aesthetic).is_some_and(|scale| scale.kind == ScaleKind::Date);
    let write = |all: &[f64]| {
        let each = if dated {
            instants(all)
        } else {
            all.iter().map(|value| format!("{value}")).collect()
        };
        format!("[{}]", each.join(", "))
    };
    let mut said: Vec<String> = Vec::new();
    let setting = plot
        .axis_setting(aesthetic)
        .filter(|axis| (axis.kind == AxisKind::Date) == dated);
    if let Some(kind @ (AxisKind::Log | AxisKind::Sqrt)) = setting.map(|axis| axis.kind) {
        said.push(format!("type: {}", kind.name()));
    }
    said.push(format!("limits: {}", write(&[limits.0, limits.1])));
    if let Some(axis) = setting {
        if let Some(breaks) = &axis.breaks {
            said.push(format!("breaks: {}", write(breaks)));
        }
        if let Some(labels) = &axis.labels {
            let each: Vec<String> = labels.iter().map(|label| quoted(label)).collect();
            said.push(format!("labels: [{}]", each.join(", ")));
        } else if let Some(pattern) = &axis.pattern {
            said.push(format!("labels: {}", quoted(pattern)));
        }
    }
    format!(".scale_{}({})", aesthetic.name(), said.join(", "))
}

/// The scales whose keys a view switches off.
fn keyed(id: &str) -> Option<Aesthetic> {
    [
        Aesthetic::Color,
        Aesthetic::Fill,
        Aesthetic::Shape,
        Aesthetic::Linetype,
    ]
    .into_iter()
    .find(|aesthetic| aesthetic.name() == id)
}

/// The rows that stay, and the colours and shapes they keep, with `hidden` keys switched off.
fn hide(plot: &Plot, base: &Scene, hidden: &[(&'static str, usize)], out: &mut Writes) {
    let scales: BTreeSet<&str> = hidden.iter().map(|(id, _)| *id).collect();
    let mut palettes: Vec<String> = Vec::new();
    let mut of_plot: Vec<String> = Vec::new();
    // A layer `annotate` made has a frame of its own that no script names.
    let own: Vec<usize> = (0..plot.layers.len())
        .filter(|at| {
            plot.layers[*at]
                .data
                .as_ref()
                .is_some_and(|frame| frame.name.as_deref() != Some("annotation"))
        })
        .collect();
    let mut of_own: Vec<Vec<String>> = vec![Vec::new(); own.len()];
    for id in scales {
        let (Some(aesthetic), Some(scale)) = (keyed(id), base.scale(id)) else {
            continue;
        };
        let gone: Vec<bool> = (1..=scale.labels.len())
            .map(|place| hidden.contains(&(id, place)))
            .collect();
        if gone.iter().all(|gone| *gone) {
            out.none = true;
        }
        if aesthetic == Aesthetic::Linetype {
            out.lines |= dealt_again(&gone);
        } else if let Some(palette) = palette(plot, aesthetic, scale, &gone) {
            palettes.push(palette);
        }
        let add = |conditions: &mut Vec<String>, column: &Column, name: &str| {
            if let Some(condition) = condition(name, column, &scale.labels, &gone)
                && !conditions.contains(&condition)
            {
                conditions.push(condition);
            }
        };
        for (at, layer) in plot.layers.iter().enumerate() {
            if !layer_reads(layer, aesthetic) {
                continue;
            }
            let Some(mapping) = mapping_of(plot, layer, aesthetic) else {
                continue;
            };
            let frame = layer.data.as_ref().unwrap_or(&plot.frame);
            let Some(column) = frame.table.column(&mapping.variable) else {
                continue;
            };
            if layer.data.is_none() {
                add(&mut of_plot, column, &mapping.variable);
            } else if let Some(place) = own.iter().position(|one| *one == at) {
                add(&mut of_own[place], column, &mapping.variable);
            }
        }
    }
    if !palettes.is_empty() {
        out.calls.push(format!(".scale({})", palettes.join(", ")));
    }
    out.rows = joined(&of_plot);
    out.own = of_own.iter().map(|conditions| joined(conditions)).collect();
}

/// Whether the keys that stay are not the first ones: the engine deals colours, shapes and
/// types of line from the first.
fn dealt_again(gone: &[bool]) -> bool {
    gone.windows(2).any(|pair| pair[0] && !pair[1])
}

/// The option of `scale` that keeps the colours or the shapes of the keys that stay, where
/// the engine would deal others: a key that stays after one that goes, or Viridis, whose
/// colours are spread over as many as there are.
fn palette(plot: &Plot, aesthetic: Aesthetic, scale: &Scale, gone: &[bool]) -> Option<String> {
    let (shown, missing): (Vec<&str>, &str) = match &scale.range {
        Range::Colours(all) => (all.iter().map(String::as_str).collect(), NA_COLOUR.0),
        Range::Shapes(all) => (all.clone(), NA_SHAPE),
        _ => return None,
    };
    // The rows with no category are drawn last, in a colour and a shape the engine keeps
    // for them, and a script gives those none.
    let without =
        scale.labels.last().is_some_and(|label| label == "NA") && shown.last() == Some(&missing);
    let named = gone.len() - usize::from(without);
    let spread = matches!(plot.palette(aesthetic), Some(Palette::Viridis));
    if !dealt_again(&gone[..named]) && !spread {
        return None;
    }
    let kept: Vec<String> = (0..named)
        .filter(|at| !gone[*at])
        .filter_map(|at| shown.get(at))
        .map(|one| quoted(one))
        .collect();
    (!kept.is_empty()).then(|| format!("{}: [{}]", aesthetic.name(), kept.join(", ")))
}

/// A text as a script writes it (Language Reference, section 3.2: the escapes of a string).
fn quoted(text: &str) -> String {
    let mut out = String::from("\"");
    for one in text.chars() {
        match one {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\t' => out.push_str("\\t"),
            '\r' => out.push_str("\\r"),
            one if one.is_control() => out.push_str(&format!("\\u{{{:X}}}", one as u32)),
            one => out.push(one),
        }
    }
    out.push('"');
    out
}

/// A variable as a script writes it: in backticks where it is no plain name.
fn named(name: &str) -> String {
    let mut letters = name.chars();
    let plain = letters
        .next()
        .is_some_and(|first| first.is_ascii_alphabetic() || first == '_')
        && letters.all(|one| one.is_ascii_alphanumeric() || one == '_');
    if plain {
        name.to_string()
    } else {
        format!("`{name}`")
    }
}

/// The values of a variable that are drawn under each label of a scale, as a script writes
/// them, and whether the variable has rows with none. Two values may have one label.
fn values(column: &Column, labels: &[String]) -> (Vec<Vec<String>>, bool) {
    let mut found: Vec<Vec<String>> = vec![Vec::new(); labels.len()];
    let mut missing = false;
    let mut met: BTreeSet<String> = BTreeSet::new();
    for row in 0..column.len() {
        let value = match column.get(row) {
            None | Some(Cell::Na) => None,
            Some(Cell::Float(x)) if x.is_nan() => None,
            Some(Cell::Bool(value)) => Some(value.to_string()),
            Some(Cell::Int(value)) => Some(value.to_string()),
            Some(Cell::Float(value)) => Some(format!("{}", value + 0.0)),
            Some(Cell::Str(text) | Cell::Category(text)) => Some(quoted(text)),
            Some(_) => None,
        };
        let Some(value) = value else {
            missing = true;
            continue;
        };
        if !met.insert(value.clone()) {
            continue;
        }
        let label = labelled_cell(column, row);
        if let Some(at) = labels.iter().position(|one| *one == label) {
            found[at].push(value);
        }
    }
    (found, missing)
}

/// The condition that keeps the rows of the keys that stay: `None` where no row of the
/// variable goes. With one value left it is that value; otherwise it names those that go. A
/// `where` leaves out a row whose condition is `NA`, so the rows with no value are asked for
/// by name where their key stays.
fn condition(name: &str, column: &Column, labels: &[String], gone: &[bool]) -> Option<String> {
    let (found, missing) = values(column, labels);
    let name = named(name);
    let of = |goes: bool| -> Vec<&String> {
        found
            .iter()
            .zip(gone)
            .filter(|(_, gone)| **gone == goes)
            .flat_map(|(values, _)| values)
            .collect()
    };
    // The key of the rows with no value is the last, where there is one.
    let without = missing && labels.last().is_some_and(|label| label == "NA");
    let missing_goes = without && gone.last() == Some(&true);
    let missing_stays = missing && !missing_goes;
    let (stay, go) = (of(false), of(true));
    if go.is_empty() {
        return missing_goes.then(|| format!("!is_missing({name})"));
    }
    if stay.is_empty() && missing_stays {
        return Some(format!("is_missing({name})"));
    }
    if let ([only], false) = (stay.as_slice(), missing_stays) {
        return Some(format!("{name} == {only}"));
    }
    let each: Vec<String> = go
        .iter()
        .map(|value| format!("{name} != {value}"))
        .collect();
    let all = each.join(" && ");
    Some(match (missing_stays, each.len()) {
        (false, _) => all,
        (true, 1) => format!("{all} || is_missing({name})"),
        (true, _) => format!("({all}) || is_missing({name})"),
    })
}

/// Several conditions as one: every one of them holds.
fn joined(conditions: &[String]) -> Option<String> {
    match conditions {
        [] => None,
        [one] => Some(one.clone()),
        all => {
            let each: Vec<String> = all
                .iter()
                .map(|one| {
                    if one.contains("||") {
                        format!("({one})")
                    } else {
                        one.clone()
                    }
                })
                .collect();
            Some(each.join(" && "))
        }
    }
}
