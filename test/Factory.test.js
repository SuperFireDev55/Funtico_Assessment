const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Factory", function () {
  let factory;
  let realtor, seller, buyer;
  let realtorFee, price;

  beforeEach(async function () {
    [realtor, seller, buyer] = await ethers.getSigners();
    realtorFee = ethers.utils.parseEther("1");
    price = ethers.utils.parseEther("10");

    const Factory = await ethers.getContractFactory("Factory");
    factory = await Factory.deploy();
    await factory.deployed();
  });

  describe("Deployment", function () {
    it("deploys successfully", async function () {
      expect(factory.address).to.be.properAddress;
    });

    it("starts with zero contracts", async function () {
      expect(await factory.getInstanceCount()).to.equal(0);
    });
  });

  describe("create", function () {
    it("creates new HomeTransaction", async function () {
      await factory.connect(realtor).create(
        "123 Main St", "12345", "Boston",
        realtorFee, price, seller.address, buyer.address
      );
      expect(await factory.getInstanceCount()).to.equal(1);
    });

    it("emits ContractCreated", async function () {
      await expect(
        factory.connect(realtor).create(
          "123 Main St", "12345", "Boston",
          realtorFee, price, seller.address, buyer.address
        )
      ).to.emit(factory, "ContractCreated");
    });

    it("returns contract address", async function () {
      await factory.connect(realtor).create(
        "123 Main St", "12345", "Boston",
        realtorFee, price, seller.address, buyer.address
      );
      const instance = await factory.getInstance(0);
      expect(instance).to.not.equal(ethers.constants.AddressZero);
    });

    it("creates multiple contracts", async function () {
      await factory.connect(realtor).create(
        "123 Main St", "12345", "Boston",
        realtorFee, price, seller.address, buyer.address
      );
      await factory.connect(realtor).create(
        "456 Oak Ave", "67890", "NYC",
        ethers.utils.parseEther("2"), ethers.utils.parseEther("20"),
        seller.address, buyer.address
      );
      expect(await factory.getInstanceCount()).to.equal(2);
    });
  });

  describe("getInstance", function () {
    beforeEach(async function () {
      await factory.connect(realtor).create(
        "123 Main St", "12345", "Boston",
        realtorFee, price, seller.address, buyer.address
      );
    });

    it("returns contract at index", async function () {
      const instance = await factory.getInstance(0);
      expect(instance).to.be.properAddress;
    });

    it("reverts for invalid index", async function () {
      await expect(factory.getInstance(1)).to.be.revertedWith("index out of range");
    });
  });

  describe("getInstances", function () {
    it("returns all contracts", async function () {
      await factory.connect(realtor).create(
        "123 Main St", "12345", "Boston",
        realtorFee, price, seller.address, buyer.address
      );
      await factory.connect(realtor).create(
        "456 Oak Ave", "67890", "NYC",
        ethers.utils.parseEther("2"), ethers.utils.parseEther("20"),
        seller.address, buyer.address
      );

      const instances = await factory.getInstances();
      expect(instances.length).to.equal(2);
    });

    it("returns empty array initially", async function () {
      const instances = await factory.getInstances();
      expect(instances.length).to.equal(0);
    });
  });

  describe("getInstanceCount", function () {
    it("tracks count correctly", async function () {
      expect(await factory.getInstanceCount()).to.equal(0);

      await factory.connect(realtor).create(
        "123 Main St", "12345", "Boston",
        realtorFee, price, seller.address, buyer.address
      );
      expect(await factory.getInstanceCount()).to.equal(1);

      await factory.connect(realtor).create(
        "456 Oak Ave", "67890", "NYC",
        ethers.utils.parseEther("2"), ethers.utils.parseEther("20"),
        seller.address, buyer.address
      );
      expect(await factory.getInstanceCount()).to.equal(2);
    });
  });
});
