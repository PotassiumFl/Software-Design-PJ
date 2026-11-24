import { Repl } from "./Repl.js";
import { bootstrap } from "../host/bootstrap.js";

const started = await bootstrap();
for (const line of started.errors) {
	console.log(line);
}

new Repl(started.session, started.commands).run().catch((err: unknown) => {
	const msg = err instanceof Error ? err.message : String(err);
	console.log(`error: ${msg}`);
});
