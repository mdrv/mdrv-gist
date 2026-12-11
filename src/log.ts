import { configure, getStreamSink, type LogLevel } from '@logtape/logtape'
import { getPrettyFormatter } from '@logtape/pretty'
import stream from 'node:stream'

export interface LoggingOptions {
	verbose?: boolean
}

/**
 * Configure LogTape: every log line goes to stderr, never stdout —
 * the check report and the published gist URL stay clean on stdout.
 */
export async function configureLogging(opts: LoggingOptions = {}): Promise<void> {
	const level: LogLevel = opts.verbose ? 'debug' : 'info'
	await configure({
		// `reset: true` is required for any re-configuration, or LogTape throws.
		reset: true,
		sinks: {
			stderr: getStreamSink(stream.Writable.toWeb(process.stderr), {
				formatter: getPrettyFormatter({ timestamp: (ts) => new Date(ts).toISOString().slice(11, 19) }),
			}),
		},
		loggers: [
			{ category: ['mdrv-gist'], lowestLevel: level, sinks: ['stderr'] },
			{ category: ['logtape', 'meta'], lowestLevel: 'warning', sinks: ['stderr'] },
		],
	})
}
