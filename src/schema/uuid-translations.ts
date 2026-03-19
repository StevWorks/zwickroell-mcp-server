import { readFileSync } from "node:fs";
import { channelParameterTranslations } from "../../UUID_helpers/channelParameterMap.js";
import { TESTRESULTS_DIC } from "../../UUID_helpers/testResultTypes.js";

type TranslationEntry = {
  _id: string;
  en: string;
};

const UUID_WITH_BRACES_REGEX = /^\{?[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\}?$/;

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function canonicalize(value: string): string {
  return normalizeText(value).replace(/[^a-z0-9]/g, "");
}

export function normalizeUuid(raw: string): string {
  return raw.replace(/[{}]/g, "").trim().toUpperCase();
}

export function toBracedUuid(raw: string): string {
  return `{${normalizeUuid(raw)}}`;
}

export function looksLikeUuid(value: string): boolean {
  return UUID_WITH_BRACES_REGEX.test(value.trim());
}

const parameterEntries = JSON.parse(
  readFileSync(new URL("../../UUID_helpers/TestParameterMap.json", import.meta.url), "utf8")
) as TranslationEntry[];

const parameterByName = new Map<string, TranslationEntry>();
const parameterByCanonicalName = new Map<string, TranslationEntry>();
const parameterByUuid = new Map<string, TranslationEntry>();

for (const entry of parameterEntries) {
  parameterByName.set(normalizeText(entry.en), entry);
  parameterByCanonicalName.set(canonicalize(entry.en), entry);
  if (looksLikeUuid(entry._id)) {
    parameterByUuid.set(normalizeUuid(entry._id), entry);
  }
}

const TEST_PARAMETER_ALIASES: Record<string, string> = {
  "testing speed": "TEST_SPEED",
  "test speed": "TEST_SPEED",
  "speed": "TEST_SPEED",
  "operator": "TESTER",
  "user": "TESTER",
};

type MeasurementDescriptor = {
  names: Set<string>;
  uuids: Set<string>;
};

const measurementByName = new Map<string, MeasurementDescriptor>();
const measurementByUuid = new Map<string, MeasurementDescriptor>();

function registerMeasurement(name: string, uuidRaw: string): void {
  const uuid = normalizeUuid(uuidRaw);
  const nameKey = normalizeText(name);

  const existingByName = measurementByName.get(nameKey);
  if (existingByName) {
    existingByName.uuids.add(uuid);
  } else {
    measurementByName.set(nameKey, {
      names: new Set([name]),
      uuids: new Set([uuid]),
    });
  }

  const existingByUuid = measurementByUuid.get(uuid);
  if (existingByUuid) {
    existingByUuid.names.add(name);
  } else {
    measurementByUuid.set(uuid, {
      names: new Set([name]),
      uuids: new Set([uuid]),
    });
  }
}

for (const entry of channelParameterTranslations) {
  registerMeasurement(entry.en, entry._id);
}

for (const entry of TESTRESULTS_DIC) {
  registerMeasurement(entry.name, entry.uuid);
}

const propertyAliases: Record<string, string[]> = {
  max_force: ["Standard force", "Maximum force"],
  max_strain: ["Strain / Deformation", "Strain at maximum force"],
};

export function resolveTestParameterField(inputKey: string): string | null {
  if (inputKey.startsWith("TestParametersFlat.")) {
    return inputKey;
  }

  const normalizedInput = normalizeText(inputKey);
  const alias = TEST_PARAMETER_ALIASES[normalizedInput];
  const byName = parameterByName.get(normalizedInput);
  if (byName) {
    return `TestParametersFlat.${byName.en}`;
  }

  if (alias) {
    return `TestParametersFlat.${alias}`;
  }

  const byCanonicalName = parameterByCanonicalName.get(canonicalize(inputKey));
  if (byCanonicalName) {
    return `TestParametersFlat.${byCanonicalName.en}`;
  }

  if (looksLikeUuid(inputKey)) {
    const byUuid = parameterByUuid.get(normalizeUuid(inputKey));
    if (byUuid) {
      return `TestParametersFlat.${byUuid.en}`;
    }
  }

  return null;
}

export function resolveMeasurementUuids(propertyName: string): string[] {
  if (looksLikeUuid(propertyName)) {
    return [normalizeUuid(propertyName)];
  }

  const uuids = new Set<string>();
  const direct = measurementByName.get(normalizeText(propertyName));
  if (direct) {
    for (const uuid of direct.uuids) uuids.add(uuid);
  }

  const aliases = propertyAliases[propertyName];
  if (aliases) {
    for (const alias of aliases) {
      const aliased = measurementByName.get(normalizeText(alias));
      if (!aliased) continue;
      for (const uuid of aliased.uuids) uuids.add(uuid);
    }
  }

  return [...uuids];
}
