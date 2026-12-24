import { describe, expect, it } from "vitest";
import { addressOfApart, apartOf, type Apart } from "./apart";

describe("the places that need no project, by their addresses", () => {
  it("reads Settings and each kind of page of Help", () => {
    expect(apartOf("#/settings")).toEqual({ place: "settings" });
    expect(apartOf("#/help")).toEqual({ place: "help", stop: { kind: "home" } });
    expect(apartOf("#/help/name/reg")).toEqual({
      place: "help",
      stop: { kind: "name", name: "reg" },
    });
    expect(apartOf("#/help/coming-from-r-or-stata")).toEqual({
      place: "help",
      stop: { kind: "coming" },
    });
  });

  it("reads nothing in an address that is a project's, the projects screen's or another's", () => {
    for (const hash of ["", "#", "#/p/wages", "#/new", "#/examples", "#/settings/keys", "#/set"]) {
      expect(apartOf(hash), hash).toBeNull();
    }
    // A project may be named as a place is: its address is a project's all the same.
    expect(apartOf("#/p/settings")).toBeNull();
    expect(apartOf("#/p/help")).toBeNull();
  });

  it("writes the address that reads back as the same place", () => {
    const places: Apart[] = [
      { place: "settings" },
      { place: "help", stop: { kind: "home" } },
      { place: "help", stop: { kind: "name", name: "reg" } },
      { place: "help", stop: { kind: "using", page: "getting-started" } },
      { place: "help", stop: { kind: "language", name: null } },
      { place: "help", stop: { kind: "code", code: "E0301" } },
    ];
    for (const place of places) {
      expect(apartOf(addressOfApart(place)), addressOfApart(place)).toEqual(place);
    }
    expect(addressOfApart({ place: "settings" })).toBe("#/settings");
    expect(addressOfApart({ place: "help", stop: { kind: "home" } })).toBe("#/help");
  });
});
