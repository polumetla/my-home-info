export function toPublicSearchPayload(data: {
  homes: unknown;
  utilities: unknown;
  schools: unknown;
}) {
  return {
    homes: data.homes,
    utilities: data.utilities,
    schools: data.schools,
  };
}
