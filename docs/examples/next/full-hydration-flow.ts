import { createContainer, createToken, provideFactory } from "di-craft";
import {
	createSnapshotBus,
	dehydrate,
	type Hydratable,
	type HydrationSchema,
	hydrate,
} from "di-craft/hydration";

type UserSnapshot = {
	readonly users: readonly string[];
};

class UserState implements Hydratable<UserSnapshot> {
	private users: readonly string[] = [];

	setUsers(users: readonly string[]): void {
		this.users = users;
	}

	dehydrate(): UserSnapshot {
		return { users: this.users };
	}

	hydrate(snapshot: UserSnapshot): void {
		this.users = snapshot.users;
	}
}

const USER_STATE = createToken<UserState>("USER_STATE");
const userSchema = { user: USER_STATE } satisfies HydrationSchema;

// Server: one container owns the render state.
const serverContainer = createContainer([
	provideFactory(USER_STATE, { useFactory: () => new UserState() }),
]);
serverContainer.get(USER_STATE).setUsers(["Ada", "Grace"]);
const snapshot = dehydrate({ container: serverContainer, schema: userSchema });

// Client: a separate container and one snapshot bus per page.
const clientContainer = createContainer([
	provideFactory(USER_STATE, { useFactory: () => new UserState() }),
]);
const snapshots = createSnapshotBus();

// A streamed snapshot arrives and is parked for late consumers.
snapshots.push(userSchema, snapshot);

// A dialog mounts later and reads the parked snapshot without refetching.
const parked = snapshots.pull(userSchema);
if (parked !== undefined) {
	hydrate({ container: clientContainer, schema: userSchema, snapshot: parked });
}
