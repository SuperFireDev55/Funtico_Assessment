// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract HomeTransaction {
    uint constant timeBetweenDepositAndFinalization = 5 minutes;
    uint constant depositPercentage = 10;

    enum ContractState {
        WaitingSellerSignature,
        WaitingBuyerSignature,
        WaitingRealtorReview,
        WaitingFinalization,
        Finalized,
        Rejected
    }
    ContractState public contractState = ContractState.WaitingSellerSignature;

    address payable public realtor;
    address payable public seller;
    address payable public buyer;

    string public homeAddress;
    string public zip;
    string public city;
    uint public realtorFee;
    uint public price;

    uint public deposit;
    uint public finalizeDeadline;

    enum ClosingConditionsReview { Pending, Accepted, Rejected }
    ClosingConditionsReview closingConditionsReview = ClosingConditionsReview.Pending;

    event SellerSigned(address indexed seller);
    event BuyerSignedAndDeposited(address indexed buyer, uint256 deposit, uint256 finalizeDeadline);
    event ClosingConditionsReviewed(address indexed realtor, bool accepted);
    event TransactionFinalized(address indexed buyer, uint256 totalPrice);
    event TransactionWithdrawn(address indexed initiator, uint256 refundAmount);

    constructor(
        string memory _address,
        string memory _zip,
        string memory _city,
        uint _realtorFee,
        uint _price,
        address payable _realtor,
        address payable _seller,
        address payable _buyer
    ) {
        require(_realtor != address(0), "Realtor address cannot be zero");
        require(_seller != address(0), "Seller address cannot be zero");
        require(_buyer != address(0), "Buyer address cannot be zero");
        require(_price >= _realtorFee, "Price needs to be more than realtor fee!");

        realtor = _realtor;
        seller = _seller;
        buyer = _buyer;
        homeAddress = _address;
        zip = _zip;
        city = _city;
        price = _price;
        realtorFee = _realtorFee;
    }

    function sellerSignContract() public {
        require(seller == msg.sender, "Only seller can sign contract");
        require(contractState == ContractState.WaitingSellerSignature, "Wrong contract state");

        contractState = ContractState.WaitingBuyerSignature;
        emit SellerSigned(msg.sender);
    }

    function buyerSignContractAndPayDeposit() public payable {
        require(buyer == msg.sender, "Only buyer can sign contract");
        require(contractState == ContractState.WaitingBuyerSignature, "Wrong contract state");
        require(msg.value >= price * depositPercentage / 100 && msg.value <= price, "Buyer needs to deposit between 10% and 100% to sign contract");

        contractState = ContractState.WaitingRealtorReview;
        deposit = msg.value;
        finalizeDeadline = block.timestamp + timeBetweenDepositAndFinalization;

        emit BuyerSignedAndDeposited(msg.sender, deposit, finalizeDeadline);
    }

    function realtorReviewedClosingConditions(bool accepted) public {
        require(realtor == msg.sender, "Only realtor can review closing conditions");
        require(contractState == ContractState.WaitingRealtorReview, "Wrong contract state");

        if (accepted) {
            closingConditionsReview = ClosingConditionsReview.Accepted;
            contractState = ContractState.WaitingFinalization;
        } else {
            closingConditionsReview = ClosingConditionsReview.Rejected;
            contractState = ContractState.Rejected;

            uint256 refundAmount = deposit;
            deposit = 0;
            buyer.transfer(refundAmount);
        }

        emit ClosingConditionsReviewed(msg.sender, accepted);
    }

    function buyerFinalizeTransaction() public payable {
        require(buyer == msg.sender, "Only buyer can finalize transaction");
        require(contractState == ContractState.WaitingFinalization, "Wrong contract state");
        require(block.timestamp <= finalizeDeadline, "Finalization deadline has passed");
        require(msg.value + deposit == price, "Buyer needs to pay the rest of the cost to finalize transaction");

        contractState = ContractState.Finalized;
        uint256 sellerAmount = price - realtorFee;
        uint256 realtorAmount = realtorFee;

        seller.transfer(sellerAmount);
        realtor.transfer(realtorAmount);

        emit TransactionFinalized(msg.sender, price);
    }

    function anyWithdrawFromTransaction() public {
        require(buyer == msg.sender || block.timestamp > finalizeDeadline, "Only buyer can withdraw before transaction deadline");
        require(contractState == ContractState.WaitingFinalization, "Wrong contract state");

        contractState = ContractState.Rejected;
        uint256 buyerRefund = deposit - realtorFee;
        uint256 realtorAmount = realtorFee;
        deposit = 0;

        buyer.transfer(buyerRefund);
        realtor.transfer(realtorAmount);

        emit TransactionWithdrawn(msg.sender, buyerRefund);
    }
}
