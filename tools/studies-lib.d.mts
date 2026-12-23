// The types of `studies-lib.mjs`, for the build's configuration and the tests that are checked
// as TypeScript.

/** Every file under a folder, by its path from it, with `/` between the parts, in order. */
export function filesOf(folder: string, under?: string): string[];

/** The studies kept, by their folders' names, in order. */
export function studies(root: string): string[];

/** What the list of example projects shows for a study: kept beside it, in its folder. */
export const ABOUT: string;

/** Whether a file of a study's folder is part of the project its reader is given. */
export function travels(file: string): boolean;

/** The scripts of a study, in the order their numbers give. */
export function scriptsOf(folder: string): string[];

/** The licences a study's data may be passed on by, as the list writes them. */
export const LICENCES: string[];

/** What a study says of itself for the list (`about.json`). */
export interface About {
  place: number;
  title: string;
  question: string;
  study: string;
  data: string;
  licence: string;
}

export function aboutOf(folder: string): About;

/** A study as it travels: its zip, how many files it holds and their bytes in all. */
export function zipOf(
  folder: string,
): Promise<{ zip: Uint8Array; files: number; unpacked: number }>;

/** The address a study's zip is served at: its name, and the head of its digest. */
export function addressOf(name: string, sha256: string): string;

/** A study as the list has it: its words, and its zip's address, size and SHA-256. */
export interface Listed {
  name: string;
  title: string;
  question: string;
  study: string;
  data: string;
  licence: string;
  url: string;
  bytes: number;
  sha256: string;
  files: number;
  unpacked: number;
}

/** The list of the example projects, in the order of their places, and each zip by its address. */
export function listOf(root: string): Promise<{ list: Listed[]; zips: Map<string, Uint8Array> }>;
