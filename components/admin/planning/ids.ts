/** A temporary id for a row made in the browser. The server keeps it if it looks right, or makes a new one. */
export const newLocalId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join("");
