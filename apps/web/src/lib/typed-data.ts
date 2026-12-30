import type { TypedDataDefinition, TypedDataDomain, TypedDataParameter } from "viem";

type TypedFields = Record<string, readonly TypedDataParameter[]>;

const DOMAIN_TYPE = "EIP712Domain";
const INTEGER = /^u?int\d*$/;
const ARRAY = /^(.+)\[\d*\]$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isParameter(value: unknown): value is TypedDataParameter {
  return isRecord(value) && typeof value.name === "string" && typeof value.type === "string";
}

function parseTypes(value: unknown): TypedFields {
  if (!isRecord(value)) throw new Error("Typed data has no types.");
  const types: TypedFields = {};
  for (const [name, fields] of Object.entries(value)) {
    if (name === DOMAIN_TYPE) continue;
    if (!Array.isArray(fields) || !fields.every(isParameter)) {
      throw new Error(`Typed data type ${name} is malformed.`);
    }
    types[name] = fields;
  }
  return types;
}

function revive(types: TypedFields, type: string, value: unknown): unknown {
  const array = ARRAY.exec(type);
  if (array) {
    if (!Array.isArray(value)) throw new Error(`Typed data field of type ${type} is not a list.`);
    return value.map((item) => revive(types, array[1] ?? type, item));
  }
  if (INTEGER.test(type) && (typeof value === "string" || typeof value === "number")) {
    return BigInt(value);
  }
  const fields = types[type];
  if (!fields) return value;
  if (!isRecord(value)) throw new Error(`Typed data field of type ${type} is not an object.`);
  return Object.fromEntries(
    fields.map((field) => [field.name, revive(types, field.type, value[field.name])])
  );
}

function parseDomain(value: unknown): TypedDataDomain {
  if (!isRecord(value)) throw new Error("Typed data has no domain.");
  const domain: TypedDataDomain = {};
  if (typeof value.name === "string") domain.name = value.name;
  if (typeof value.version === "string") domain.version = value.version;
  if (typeof value.chainId === "string" || typeof value.chainId === "number") {
    domain.chainId = BigInt(value.chainId);
  }
  if (typeof value.verifyingContract === "string" && value.verifyingContract.startsWith("0x")) {
    domain.verifyingContract = `0x${value.verifyingContract.slice(2)}`;
  }
  if (typeof value.salt === "string" && value.salt.startsWith("0x")) {
    domain.salt = `0x${value.salt.slice(2)}`;
  }
  return domain;
}

export function parseTypedData(json: string): TypedDataDefinition<Record<string, unknown>, string> {
  const parsed: unknown = JSON.parse(json);
  if (!isRecord(parsed) || typeof parsed.primaryType !== "string") {
    throw new Error("Typed data has no primary type.");
  }
  const types = parseTypes(parsed.types);
  const primaryType = parsed.primaryType;
  const message = revive(types, primaryType, parsed.message);
  if (!isRecord(message)) throw new Error("Typed data has no message.");
  return {
    domain: parseDomain(parsed.domain),
    types,
    primaryType,
    message,
  };
}
