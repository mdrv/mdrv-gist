// crustjs 0.8: flag names come from the record key in `.flags({ port: portFlag })`,
// so these defs carry only short/type/description/default.
// `as const` keeps short/type literals — required for the command builder to
// infer flag value types.
export const portFlag = {
	short: 'p',
	type: 'number',
	description: 'TCP port for the preview server (default 6173)',
} as const
export const openFlag = {
	type: 'boolean',
	description: 'Open the preview in your browser',
} as const
export const publicFlag = {
	type: 'boolean',
	description: 'Create a public gist instead of a secret one',
} as const
export const descFlag = {
	type: 'string',
	description: 'Gist description (default: the folder name)',
} as const
export const dryRunFlag = {
	type: 'boolean',
	description: 'Print the gh command without creating anything',
} as const
