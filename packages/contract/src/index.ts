import type {
  InferContractRouterInputs,
  InferContractRouterOutputs,
  RouterContractClient,
} from "@orpc/contract";

import { accountContract } from "./account/account-contract.ts";
import { organizationContract } from "./organization/organization-contract.ts";
import { todoContract } from "./todo/todo-contract.ts";
import { waitlistContract } from "./waitlist/waitlist-contract.ts";

/** The API's single source of truth: @repo/service implements it, clients type against it. */
export const contract = {
  account: accountContract,
  organization: organizationContract,
  todo: todoContract,
  waitlist: waitlistContract,
};

type Contract = typeof contract;

export type ContractClient = RouterContractClient<Contract>;

/**
 * A procedure's input type, for client code that builds one before calling.
 *
 * @public
 */
export type RouterInputs = InferContractRouterInputs<Contract>;

export type RouterOutputs = InferContractRouterOutputs<Contract>;
