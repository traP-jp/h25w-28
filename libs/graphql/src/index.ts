import { GraphQLScalarType, GraphQLError } from 'graphql';

export const DateTimeScalar = new GraphQLScalarType({
  name: 'DateTime',
  description: 'ISO-8601 DateTime',
  serialize: (value: unknown) => (value as Date).toISOString(),
  parseValue: (value: unknown) => new Date(value as string),
});

export function appError(code: string, message: string, extra?: Record<string, unknown>) {
  return new GraphQLError(message, {
    extensions: {
      code,
      ...extra,
    },
  });
}
