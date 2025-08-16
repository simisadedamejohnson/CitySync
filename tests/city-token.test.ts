import { describe, it, expect, beforeEach } from "vitest";

interface ContractState {
	admin: string;
	paused: boolean;
	totalSupply: bigint;
	balances: Map<string, bigint>;
	allowances: Map<string, bigint>; // Key as "owner_spender"
	stakedBalances: Map<string, bigint>;
	MAX_SUPPLY: bigint;
}

interface ContractFunctions {
	isAdmin(caller: string): boolean;
	transferAdmin(
		caller: string,
		newAdmin: string
	): { value: true } | { error: number };
	setPaused(
		caller: string,
		pause: boolean
	): { value: boolean } | { error: number };
	mintTokens(
		caller: string,
		recipient: string,
		amount: bigint
	): { value: true } | { error: number };
	burnTokens(
		caller: string,
		amount: bigint
	): { value: true } | { error: number };
	transfer(
		caller: string,
		recipient: string,
		amount: bigint
	): { value: true } | { error: number };
	approve(
		caller: string,
		spender: string,
		amount: bigint
	): { value: true } | { error: number };
	transferFrom(
		caller: string,
		owner: string,
		recipient: string,
		amount: bigint
	): { value: true } | { error: number };
	stakeTokens(
		caller: string,
		amount: bigint
	): { value: true } | { error: number };
	unstakeTokens(
		caller: string,
		amount: bigint
	): { value: true } | { error: number };
	getBalance(account: string): { value: bigint };
	getAllowance(owner: string, spender: string): { value: bigint };
	getStakedBalance(account: string): { value: bigint };
	getTotalSupply(): { value: bigint };
}

const createMockContract = (): ContractState & ContractFunctions => {
	const state: ContractState = {
		admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
		paused: false,
		totalSupply: 0n,
		balances: new Map<string, bigint>(),
		allowances: new Map<string, bigint>(),
		stakedBalances: new Map<string, bigint>(),
		MAX_SUPPLY: 100_000_000_000_000n,
	};

	return {
		...state,
		isAdmin(caller: string) {
			return caller === state.admin;
		},
		transferAdmin(caller: string, newAdmin: string) {
			if (!this.isAdmin(caller)) return { error: 100 };
			if (newAdmin === "SP000000000000000000002Q6VF78") return { error: 106 };
			state.admin = newAdmin;
			return { value: true };
		},
		setPaused(caller: string, pause: boolean) {
			if (!this.isAdmin(caller)) return { error: 100 };
			state.paused = pause;
			return { value: pause };
		},
		mintTokens(caller: string, recipient: string, amount: bigint) {
			if (!this.isAdmin(caller)) return { error: 100 };
			if (recipient === "SP000000000000000000002Q6VF78") return { error: 106 };
			if (amount <= 0n) return { error: 107 };
			if (state.totalSupply + amount > state.MAX_SUPPLY) return { error: 104 };
			state.balances.set(
				recipient,
				(state.balances.get(recipient) || 0n) + amount
			);
			state.totalSupply += amount;
			return { value: true };
		},
		burnTokens(caller: string, amount: bigint) {
			if (state.paused) return { error: 105 };
			if (amount <= 0n) return { error: 107 };
			const bal = state.balances.get(caller) || 0n;
			if (bal < amount) return { error: 101 };
			state.balances.set(caller, bal - amount);
			state.totalSupply -= amount;
			return { value: true };
		},
		transfer(caller: string, recipient: string, amount: bigint) {
			if (state.paused) return { error: 105 };
			if (recipient === "SP000000000000000000002Q6VF78") return { error: 106 };
			if (amount <= 0n) return { error: 107 };
			const bal = state.balances.get(caller) || 0n;
			if (bal < amount) return { error: 101 };
			state.balances.set(caller, bal - amount);
			state.balances.set(
				recipient,
				(state.balances.get(recipient) || 0n) + amount
			);
			return { value: true };
		},
		approve(caller: string, spender: string, amount: bigint) {
			if (state.paused) return { error: 105 };
			if (spender === "SP000000000000000000002Q6VF78") return { error: 106 };
			if (caller === spender) return { error: 108 };
			const key = `${caller}_${spender}`;
			state.allowances.set(key, amount);
			return { value: true };
		},
		transferFrom(
			caller: string,
			owner: string,
			recipient: string,
			amount: bigint
		) {
			if (state.paused) return { error: 105 };
			if (
				owner === "SP000000000000000000002Q6VF78" ||
				recipient === "SP000000000000000000002Q6VF78"
			)
				return { error: 106 };
			if (amount <= 0n) return { error: 107 };
			const key = `${owner}_${caller}`;
			const allowance = state.allowances.get(key) || 0n;
			if (allowance < amount) return { error: 103 };
			const ownerBal = state.balances.get(owner) || 0n;
			if (ownerBal < amount) return { error: 101 };
			state.allowances.set(key, allowance - amount);
			state.balances.set(owner, ownerBal - amount);
			state.balances.set(
				recipient,
				(state.balances.get(recipient) || 0n) + amount
			);
			return { value: true };
		},
		stakeTokens(caller: string, amount: bigint) {
			if (state.paused) return { error: 105 };
			if (amount <= 0n) return { error: 107 };
			const bal = state.balances.get(caller) || 0n;
			if (bal < amount) return { error: 101 };
			state.balances.set(caller, bal - amount);
			state.stakedBalances.set(
				caller,
				(state.stakedBalances.get(caller) || 0n) + amount
			);
			return { value: true };
		},
		unstakeTokens(caller: string, amount: bigint) {
			if (state.paused) return { error: 105 };
			if (amount <= 0n) return { error: 107 };
			const staked = state.stakedBalances.get(caller) || 0n;
			if (staked < amount) return { error: 102 };
			state.stakedBalances.set(caller, staked - amount);
			state.balances.set(caller, (state.balances.get(caller) || 0n) + amount);
			return { value: true };
		},
		getBalance(account: string) {
			return { value: state.balances.get(account) || 0n };
		},
		getAllowance(owner: string, spender: string) {
			const key = `${owner}_${spender}`;
			return { value: state.allowances.get(key) || 0n };
		},
		getStakedBalance(account: string) {
			return { value: state.stakedBalances.get(account) || 0n };
		},
		getTotalSupply() {
			return { value: state.totalSupply };
		},
	};
};

describe("City Token Contract", () => {
	let mockContract: ContractState & ContractFunctions;

	beforeEach(() => {
		mockContract = createMockContract();
	});

	it("should not transfer admin if not authorized", () => {
		const result = mockContract.transferAdmin("STUNAUTO", "STNEWADMIN");
		expect(result).toEqual({ error: 100 });
	});

	it("should mint tokens when called by admin", () => {
		const result = mockContract.mintTokens(
			mockContract.admin,
			"STRECIPIENT",
			1000n
		);
		expect(result).toEqual({ value: true });
		expect(mockContract.getBalance("STRECIPIENT").value).toBe(1000n);
		expect(mockContract.getTotalSupply().value).toBe(1000n);
	});

	it("should prevent minting over max supply", () => {
		const result = mockContract.mintTokens(
			mockContract.admin,
			"STRECIPIENT",
			200_000_000_000_000n
		);
		expect(result).toEqual({ error: 104 });
	});

	it("should burn tokens from caller's balance", () => {
		mockContract.mintTokens(mockContract.admin, "STBURNER", 500n);
		const result = mockContract.burnTokens("STBURNER", 200n);
		expect(result).toEqual({ value: true });
		expect(mockContract.getBalance("STBURNER").value).toBe(300n);
		expect(mockContract.getTotalSupply().value).toBe(300n);
	});

	it("should transfer tokens", () => {
		mockContract.mintTokens(mockContract.admin, "STSENDER", 500n);
		const result = mockContract.transfer("STSENDER", "STRECIPIENT", 200n);
		expect(result).toEqual({ value: true });
		expect(mockContract.getBalance("STSENDER").value).toBe(300n);
		expect(mockContract.getBalance("STRECIPIENT").value).toBe(200n);
	});

	it("should approve allowance", () => {
		const result = mockContract.approve("STOWNER", "STSPENDER", 100n);
		expect(result).toEqual({ value: true });
		expect(mockContract.getAllowance("STOWNER", "STSPENDER").value).toBe(100n);
	});

	it("should transfer from using allowance", () => {
		mockContract.mintTokens(mockContract.admin, "STOWNER", 500n);
		mockContract.approve("STOWNER", "STSPENDER", 200n);
		const result = mockContract.transferFrom(
			"STSPENDER",
			"STOWNER",
			"STRECIPIENT",
			100n
		);
		expect(result).toEqual({ value: true });
		expect(mockContract.getBalance("STOWNER").value).toBe(400n);
		expect(mockContract.getBalance("STRECIPIENT").value).toBe(100n);
		expect(mockContract.getAllowance("STOWNER", "STSPENDER").value).toBe(100n);
	});

	it("should stake tokens", () => {
		mockContract.mintTokens(mockContract.admin, "STSTAKER", 500n);
		const result = mockContract.stakeTokens("STSTAKER", 200n);
		expect(result).toEqual({ value: true });
		expect(mockContract.getBalance("STSTAKER").value).toBe(300n);
		expect(mockContract.getStakedBalance("STSTAKER").value).toBe(200n);
	});

	it("should unstake tokens", () => {
		mockContract.mintTokens(mockContract.admin, "STSTAKER", 500n);
		mockContract.stakeTokens("STSTAKER", 200n);
		const result = mockContract.unstakeTokens("STSTAKER", 100n);
		expect(result).toEqual({ value: true });
		expect(mockContract.getStakedBalance("STSTAKER").value).toBe(100n);
		expect(mockContract.getBalance("STSTAKER").value).toBe(400n);
	});

	it("should not allow operations when paused", () => {
		mockContract.setPaused(mockContract.admin, true);
		const transferResult = mockContract.transfer(
			"STSENDER",
			"STRECIPIENT",
			10n
		);
		expect(transferResult).toEqual({ error: 105 });
		const stakeResult = mockContract.stakeTokens("STSTAKER", 10n);
		expect(stakeResult).toEqual({ error: 105 });
	});

	it("should prevent zero amount operations", () => {
		const mintResult = mockContract.mintTokens(
			mockContract.admin,
			"STRECIPIENT",
			0n
		);
		expect(mintResult).toEqual({ error: 107 });
	});

	it("should prevent self-approval", () => {
		const approveResult = mockContract.approve("STOWNER", "STOWNER", 100n);
		expect(approveResult).toEqual({ error: 108 });
	});
});
