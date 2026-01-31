const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("HomeTransaction", function () {
  let homeTransaction;
  let realtor, seller, buyer, other;
  let realtorFee, price;

  beforeEach(async function () {
    [realtor, seller, buyer, other] = await ethers.getSigners();
    realtorFee = ethers.utils.parseEther("1");
    price = ethers.utils.parseEther("10");

    const HomeTransaction = await ethers.getContractFactory("HomeTransaction");
    homeTransaction = await HomeTransaction.deploy(
      "123 Main St", "12345", "Boston",
      realtorFee, price,
      realtor.address, seller.address, buyer.address
    );
    await homeTransaction.deployed();
  });

  describe("Deployment", function () {
    it("sets correct roles", async function () {
      expect(await homeTransaction.realtor()).to.equal(realtor.address);
      expect(await homeTransaction.seller()).to.equal(seller.address);
      expect(await homeTransaction.buyer()).to.equal(buyer.address);
    });

    it("sets property details", async function () {
      expect(await homeTransaction.homeAddress()).to.equal("123 Main St");
      expect(await homeTransaction.price()).to.equal(price);
      expect(await homeTransaction.realtorFee()).to.equal(realtorFee);
    });

    it("starts in WaitingSellerSignature", async function () {
      expect(await homeTransaction.contractState()).to.equal(0);
    });

    it("rejects zero realtor address", async function () {
      const HT = await ethers.getContractFactory("HomeTransaction");
      await expect(
        HT.deploy("addr", "zip", "city", realtorFee, price,
          ethers.constants.AddressZero, seller.address, buyer.address)
      ).to.be.revertedWith("Realtor address cannot be zero");
    });

    it("rejects zero seller address", async function () {
      const HT = await ethers.getContractFactory("HomeTransaction");
      await expect(
        HT.deploy("addr", "zip", "city", realtorFee, price,
          realtor.address, ethers.constants.AddressZero, buyer.address)
      ).to.be.revertedWith("Seller address cannot be zero");
    });

    it("rejects zero buyer address", async function () {
      const HT = await ethers.getContractFactory("HomeTransaction");
      await expect(
        HT.deploy("addr", "zip", "city", realtorFee, price,
          realtor.address, seller.address, ethers.constants.AddressZero)
      ).to.be.revertedWith("Buyer address cannot be zero");
    });

    it("rejects price < realtorFee", async function () {
      const HT = await ethers.getContractFactory("HomeTransaction");
      await expect(
        HT.deploy("addr", "zip", "city",
          ethers.utils.parseEther("10"), ethers.utils.parseEther("5"),
          realtor.address, seller.address, buyer.address)
      ).to.be.revertedWith("Price needs to be more than realtor fee!");
    });
  });

  describe("sellerSignContract", function () {
    it("lets seller sign", async function () {
      await expect(homeTransaction.connect(seller).sellerSignContract())
        .to.emit(homeTransaction, "SellerSigned");
      expect(await homeTransaction.contractState()).to.equal(1);
    });

    it("rejects non-seller", async function () {
      await expect(homeTransaction.connect(buyer).sellerSignContract())
        .to.be.revertedWith("Only seller can sign contract");
    });

    it("rejects double sign", async function () {
      await homeTransaction.connect(seller).sellerSignContract();
      await expect(homeTransaction.connect(seller).sellerSignContract())
        .to.be.revertedWith("Wrong contract state");
    });
  });

  describe("buyerSignContractAndPayDeposit", function () {
    beforeEach(async function () {
      await homeTransaction.connect(seller).sellerSignContract();
    });

    it("lets buyer sign with deposit", async function () {
      const deposit = ethers.utils.parseEther("1");
      await expect(
        homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: deposit })
      ).to.emit(homeTransaction, "BuyerSignedAndDeposited");

      expect(await homeTransaction.contractState()).to.equal(2);
      expect(await homeTransaction.deposit()).to.equal(deposit);
    });

    it("rejects non-buyer", async function () {
      await expect(
        homeTransaction.connect(seller).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("1") })
      ).to.be.revertedWith("Only buyer can sign contract");
    });

    it("rejects low deposit", async function () {
      await expect(
        homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("0.5") })
      ).to.be.revertedWith("Buyer needs to deposit between 10% and 100% to sign contract");
    });

    it("rejects deposit > price", async function () {
      await expect(
        homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("11") })
      ).to.be.revertedWith("Buyer needs to deposit between 10% and 100% to sign contract");
    });
  });

  describe("realtorReviewedClosingConditions", function () {
    beforeEach(async function () {
      await homeTransaction.connect(seller).sellerSignContract();
      await homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("1") });
    });

    it("accepts closing conditions", async function () {
      await expect(homeTransaction.connect(realtor).realtorReviewedClosingConditions(true))
        .to.emit(homeTransaction, "ClosingConditionsReviewed").withArgs(realtor.address, true);
      expect(await homeTransaction.contractState()).to.equal(3);
    });

    it("rejects and refunds buyer", async function () {
      const balBefore = await ethers.provider.getBalance(buyer.address);
      await homeTransaction.connect(realtor).realtorReviewedClosingConditions(false);
      const balAfter = await ethers.provider.getBalance(buyer.address);

      expect(await homeTransaction.contractState()).to.equal(5);
      expect(balAfter).to.be.gt(balBefore);
    });

    it("rejects non-realtor", async function () {
      await expect(homeTransaction.connect(seller).realtorReviewedClosingConditions(true))
        .to.be.revertedWith("Only realtor can review closing conditions");
    });
  });

  describe("buyerFinalizeTransaction", function () {
    beforeEach(async function () {
      await homeTransaction.connect(seller).sellerSignContract();
      await homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("1") });
      await homeTransaction.connect(realtor).realtorReviewedClosingConditions(true);
    });

    it("finalizes transaction", async function () {
      const sellerBal = await ethers.provider.getBalance(seller.address);
      const realtorBal = await ethers.provider.getBalance(realtor.address);

      await expect(
        homeTransaction.connect(buyer).buyerFinalizeTransaction({ value: ethers.utils.parseEther("9") })
      ).to.emit(homeTransaction, "TransactionFinalized");

      expect(await homeTransaction.contractState()).to.equal(4);

      const sellerBalAfter = await ethers.provider.getBalance(seller.address);
      const realtorBalAfter = await ethers.provider.getBalance(realtor.address);

      expect(sellerBalAfter.sub(sellerBal)).to.equal(ethers.utils.parseEther("9"));
      expect(realtorBalAfter.sub(realtorBal)).to.equal(ethers.utils.parseEther("1"));
    });

    it("rejects wrong amount", async function () {
      await expect(
        homeTransaction.connect(buyer).buyerFinalizeTransaction({ value: ethers.utils.parseEther("5") })
      ).to.be.revertedWith("Buyer needs to pay the rest of the cost to finalize transaction");
    });

    it("rejects non-buyer", async function () {
      await expect(
        homeTransaction.connect(seller).buyerFinalizeTransaction({ value: ethers.utils.parseEther("9") })
      ).to.be.revertedWith("Only buyer can finalize transaction");
    });

    it("rejects after deadline", async function () {
      await time.increase(6 * 60);
      await expect(
        homeTransaction.connect(buyer).buyerFinalizeTransaction({ value: ethers.utils.parseEther("9") })
      ).to.be.revertedWith("Finalization deadline has passed");
    });
  });

  describe("anyWithdrawFromTransaction", function () {
    beforeEach(async function () {
      await homeTransaction.connect(seller).sellerSignContract();
      await homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("1") });
      await homeTransaction.connect(realtor).realtorReviewedClosingConditions(true);
    });

    it("lets buyer withdraw", async function () {
      const realtorBal = await ethers.provider.getBalance(realtor.address);
      await homeTransaction.connect(buyer).anyWithdrawFromTransaction();

      expect(await homeTransaction.contractState()).to.equal(5);
      const realtorBalAfter = await ethers.provider.getBalance(realtor.address);
      expect(realtorBalAfter.sub(realtorBal)).to.equal(ethers.utils.parseEther("1"));
    });

    it("sends refund to buyer not seller", async function () {
      const sellerBal = await ethers.provider.getBalance(seller.address);
      await homeTransaction.connect(buyer).anyWithdrawFromTransaction();
      const sellerBalAfter = await ethers.provider.getBalance(seller.address);

      expect(sellerBalAfter).to.equal(sellerBal);
    });

    it("allows withdraw after deadline by anyone", async function () {
      await time.increase(6 * 60);
      await expect(homeTransaction.connect(other).anyWithdrawFromTransaction())
        .to.emit(homeTransaction, "TransactionWithdrawn");
    });

    it("rejects non-buyer before deadline", async function () {
      await expect(homeTransaction.connect(seller).anyWithdrawFromTransaction())
        .to.be.revertedWith("Only buyer can withdraw before transaction deadline");
    });
  });

  describe("Events", function () {
    it("emits SellerSigned", async function () {
      await expect(homeTransaction.connect(seller).sellerSignContract())
        .to.emit(homeTransaction, "SellerSigned").withArgs(seller.address);
    });

    it("emits BuyerSignedAndDeposited", async function () {
      await homeTransaction.connect(seller).sellerSignContract();
      await expect(
        homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("1") })
      ).to.emit(homeTransaction, "BuyerSignedAndDeposited");
    });

    it("emits ClosingConditionsReviewed", async function () {
      await homeTransaction.connect(seller).sellerSignContract();
      await homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("1") });
      await expect(homeTransaction.connect(realtor).realtorReviewedClosingConditions(true))
        .to.emit(homeTransaction, "ClosingConditionsReviewed").withArgs(realtor.address, true);
    });

    it("emits TransactionFinalized", async function () {
      await homeTransaction.connect(seller).sellerSignContract();
      await homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("1") });
      await homeTransaction.connect(realtor).realtorReviewedClosingConditions(true);
      await expect(
        homeTransaction.connect(buyer).buyerFinalizeTransaction({ value: ethers.utils.parseEther("9") })
      ).to.emit(homeTransaction, "TransactionFinalized").withArgs(buyer.address, price);
    });

    it("emits TransactionWithdrawn", async function () {
      await homeTransaction.connect(seller).sellerSignContract();
      await homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: ethers.utils.parseEther("1") });
      await homeTransaction.connect(realtor).realtorReviewedClosingConditions(true);
      await expect(homeTransaction.connect(buyer).anyWithdrawFromTransaction())
        .to.emit(homeTransaction, "TransactionWithdrawn");
    });
  });
});
