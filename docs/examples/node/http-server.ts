import { createServer } from "node:http";

import { createToken, provideFactory, provideValue, Scopes } from "di-craft";
import { createNodeDi } from "di-craft/node";

type RequestContext = {
	readonly requestId: string;
};

class UsersService {
	private readonly requestContext: RequestContext;

	constructor(requestContext: RequestContext) {
		this.requestContext = requestContext;
	}

	list(): readonly string[] {
		return [`users:${this.requestContext.requestId}`];
	}
}

const REQUEST_CONTEXT = createToken<RequestContext>("REQUEST_CONTEXT");
const USERS_SERVICE = createToken<UsersService>("USERS_SERVICE");

const di = createNodeDi<RequestContext>({
	providers: [
		provideFactory(USERS_SERVICE, {
			scope: Scopes.Scoped,
			deps: { requestContext: REQUEST_CONTEXT },
			useFactory: ({ requestContext }) => new UsersService(requestContext),
		}),
	],
	requestProviders: (context) =>
		context === undefined ? [] : [provideValue(REQUEST_CONTEXT, context)],
});

const server = createServer(async (req, res) => {
	const requestId = req.headers["x-request-id"];
	const context: RequestContext = {
		requestId: typeof requestId === "string" ? requestId : "anonymous",
	};

	try {
		await di.runWithRequestContainer({
			context,
			run: async (container) => {
				const users = container.get(USERS_SERVICE).list();
				res.writeHead(200, { "content-type": "application/json" });
				res.end(JSON.stringify({ users }));
			},
		});
	} catch (error) {
		console.error(error);
		res.writeHead(500);
		res.end();
	}
});

// Call these from your application shutdown hook.
const close = async (): Promise<void> => {
	await new Promise<void>((resolve) => server.close(() => resolve()));
	await di.disposeRootContainer();
};
void close;

// Listen only when this example is executed directly.
if (import.meta.main) {
	server.listen(3000, () => {
		console.log("listening on http://localhost:3000");
	});
}
