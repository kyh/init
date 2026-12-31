import type {
  InferContractRouterInputs,
  InferContractRouterOutputs,
  RouterContractClient,
} from "@orpc/contract";

import { accountContract } from "./account/account-contract.ts";
import { billingContract } from "./billing/billing-contract.ts";
import { connectionContract } from "./connection/connection-contract.ts";
import { invitationContract } from "./invitation/invitation-contract.ts";
import { memberContract } from "./member/member-contract.ts";
import { organizationContract } from "./organization/organization-contract.ts";
import { todoContract } from "./todo/todo-contract.ts";
import { waitlistContract } from "./waitlist/waitlist-contract.ts";

/** The API's single source of truth: @repo/service implements it, clients type against it. */
export const contract = {
  account: accountContract,
  billing: billingContract, // if: billing
  connection: connectionContract, // if: mcp
  invitation: invitationContract, // if: organizations
  member: memberContract, // if: organizations
  organization: organizationContract, // if: organizations
  todo: todoContract,
  waitlist: waitlistContract, // if: marketing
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
