/**
 * The colour of an amount: green for a gain, red for a loss. What shows as nothing ("$0.00", "0%") is neither and keeps
 * the colour of the text around it. `least` is the smallest amount that shows (half a cent; .0005 for whole tenths of a percent).
 */
export const signTone = (value: number | null | undefined, least = .005) => !value || Math.abs(value) < least ? '' : value > 0 ? 'positive' : 'negative';
