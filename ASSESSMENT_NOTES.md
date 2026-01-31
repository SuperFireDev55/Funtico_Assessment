# Bug Fixes

## Backend

### Security
- Removed RCE vulnerability in errorHandler.js (was using Function constructor to execute code)
- Removed backdoor in auth.controller.js that was fetching and executing external code
- Moved hardcoded JWT secret to environment variables

### Database
- Fixed NoSQL injection in property.controller.js by validating ObjectIds
- Changed deprecated .update() to .updateOne()
- Changed deprecated .remove() to .deleteOne()
- Updated all callbacks to async/await for Mongoose 8 compatibility

### Other fixes
- Added missing return statements in common.controller.js
- Fixed global variable declarations (missing const/let)
- Fixed Date.now() - was being called immediately instead of passed as reference
- Fixed populate field from 'name' to 'fname lname'

## Smart Contracts

### Critical
- Fixed fund recipient bug in anyWithdrawFromTransaction() - was sending refund to seller instead of buyer
- Added reentrancy protection by updating state before transfers

### Validation
- Added zero address checks in constructor
- Added deadline check in buyerFinalizeTransaction()

### Updates
- Updated Solidity version to 0.8.19
- Changed deprecated 'now' to 'block.timestamp'
- Added missing return in Factory.create()
- Removed unnecessary payable from sellerSignContract()
- Added events for state changes

## Tests

Run with:
```
npm run test:server
npm run test:contracts
```
