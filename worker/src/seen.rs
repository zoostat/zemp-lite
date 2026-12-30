//! A view of a kept plot as the interface writes it (open decision #350, points 3, 4 and 7;
//! release 0.5, step 15): the limits along its axes and the keys of a legend switched off,
//! read into the engine's own `View`. The engine's host for a browser reads the same text
//! (`zeff_web`, `Host::plot_view`), but keeps its reader to itself, so it is written again
//! here, with the engine's sentences.
//!
//! A view of a diagram has one thing more, which the engine's view has not: `at`, the place
//! of each of its nodes on the grid of `g.plot(at:)`, where the reader has moved them
//! (release 0.5, step 17; #350, point 8). It is read here and given to the plot itself
//! ([`crate::graph::moved`]), since a diagram has no axis and no key for the engine's view.
use zeff_engine::result_schema::json::Json;
use zeff_plot::view::View;

/// The two limits of an axis under `name`, where the view gives them.
fn limits(view: &Json, name: &str) -> Result<Option<(f64, f64)>, String> {
    let wrong = || format!("`{name}` of a view is the two limits of the axis, as in `[0, 10]`");
    match view.get(name) {
        None | Some(Json::Null) => Ok(None),
        Some(given) => match given.as_array() {
            Some([Json::Number(lower), Json::Number(upper)]) => {
                match (lower.parse::<f64>(), upper.parse::<f64>()) {
                    (Ok(lower), Ok(upper)) => Ok(Some((lower, upper))),
                    _ => Err(wrong()),
                }
            }
            _ => Err(wrong()),
        },
    }
}

/// What a view asks for: the engine's view, and the places of a diagram's nodes where the
/// view gives them.
pub struct Asked {
    pub view: View,
    pub at: Option<Vec<(f64, f64)>>,
}

/// A view as an interface writes it, with the places it gives the nodes of a diagram, or
/// what is wrong with it.
pub fn asked(text: &str) -> Result<Asked, String> {
    Ok(Asked {
        view: view_of(text)?,
        at: at_of(text)?,
    })
}

/// The places a view gives the nodes of a diagram, or what is wrong with them: `at`, a
/// list with the column and the row of each node, in the order of the graph, counted from 0,
/// a part of a step allowed. `None` for a view that places none.
pub fn at_of(text: &str) -> Result<Option<Vec<(f64, f64)>>, String> {
    let wrong = || {
        "`at` of a view is the column and the row of each node of a diagram, as in `[[0, 0], [1, 0.5]]`"
            .to_string()
    };
    let parsed = Json::parse(text);
    let Some(given) = parsed.as_ref().and_then(|view| view.get("at")) else {
        return Ok(None);
    };
    if matches!(given, Json::Null) {
        return Ok(None);
    }
    let places = given.as_array().ok_or_else(wrong)?;
    places
        .iter()
        .map(|place| match place.as_array() {
            Some([Json::Number(column), Json::Number(row)]) => {
                match (column.parse::<f64>(), row.parse::<f64>()) {
                    (Ok(column), Ok(row)) if column.is_finite() && row.is_finite() => {
                        Ok((column, row))
                    }
                    _ => Err(wrong()),
                }
            }
            _ => Err(wrong()),
        })
        .collect::<Result<Vec<(f64, f64)>, String>>()
        .map(Some)
}

/// A view as an interface writes it, or what is wrong with it: an object with any of `x`
/// and `y`, each the two limits of an axis in its own units, `fit`, and `hidden`, a list of
/// keys, each with its `scale` and its `place` on it from 1. Its `at` is read by [`at_of`].
pub fn view_of(text: &str) -> Result<View, String> {
    let parsed = Json::parse(text);
    let Some(view @ Json::Object(members)) = &parsed else {
        return Err(
            "a view is an object with any of `x`, `y`, `fit`, `hidden` and `at`, as in `{\"x\": [0, 10], \"fit\": true}`"
                .to_string(),
        );
    };
    if let Some((name, _)) = members
        .iter()
        .find(|(name, _)| !["x", "y", "fit", "hidden", "at"].contains(&name.as_str()))
    {
        return Err(format!(
            "`{name}` is no part of a view, which has any of `x`, `y`, `fit`, `hidden` and `at`"
        ));
    }
    let fit = match view.get("fit") {
        None | Some(Json::Null) => false,
        Some(Json::Bool(fit)) => *fit,
        Some(_) => return Err("`fit` of a view is `true` or `false`".to_string()),
    };
    let mut hidden: Vec<(String, usize)> = Vec::new();
    match view.get("hidden") {
        None | Some(Json::Null) => {}
        Some(given) => {
            let keys = given.as_array().and_then(|keys| {
                keys.iter()
                    .map(|key| {
                        Some((
                            key.get("scale")?.as_str()?.to_string(),
                            key.get("place")?.as_count()?,
                        ))
                    })
                    .collect::<Option<Vec<(String, usize)>>>()
            });
            match keys {
                Some(keys) => hidden = keys,
                None => {
                    return Err(
                        "`hidden` of a view is a list of keys, each with its `scale` and its `place` from 1, as in `[{\"scale\": \"color\", \"place\": 2}]`"
                            .to_string(),
                    );
                }
            }
        }
    }
    Ok(View {
        x: limits(view, "x")?,
        y: limits(view, "y")?,
        fit,
        hidden,
    })
}
