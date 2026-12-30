//! A view of a kept plot as the interface writes it (open decision #350, points 3, 4 and 7;
//! release 0.5, step 15): the limits along its axes and the keys of a legend switched off,
//! read into the engine's own `View`. The engine's host for a browser reads the same text
//! (`zeff_web`, `Host::plot_view`), but keeps its reader to itself, so it is written again
//! here, with the engine's sentences.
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

/// A view as an interface writes it, or what is wrong with it: an object with any of `x`
/// and `y`, each the two limits of an axis in its own units, `fit`, and `hidden`, a list of
/// keys, each with its `scale` and its `place` on it from 1.
pub fn view_of(text: &str) -> Result<View, String> {
    let parsed = Json::parse(text);
    let Some(view @ Json::Object(members)) = &parsed else {
        return Err(
            "a view is an object with any of `x`, `y`, `fit` and `hidden`, as in `{\"x\": [0, 10], \"fit\": true}`"
                .to_string(),
        );
    };
    if let Some((name, _)) = members
        .iter()
        .find(|(name, _)| !["x", "y", "fit", "hidden"].contains(&name.as_str()))
    {
        return Err(format!(
            "`{name}` is no part of a view, which has any of `x`, `y`, `fit` and `hidden`"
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
