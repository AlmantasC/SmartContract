const { expect } = require("chai");
const { ethers } = require("hardhat");

const CREATED = 0;
const PAID = 1;
const CONFIRMED = 2;
const IN_TRANSIT = 3;
const DELIVERED = 4;
const COMPLETED = 5;
const CANCELLED = 6;

describe("EscrowMarketplace", function () {
  async function deployFixture() {
	const [seller, buyer, courier, outsider] = await ethers.getSigners();
	const price = ethers.parseEther("1");
	const EscrowMarketplace = await ethers.getContractFactory("EscrowMarketplace");
	const market = await EscrowMarketplace.deploy("Lithuanian wool jacket", price);
	await market.waitForDeployment();
	return { market, seller, buyer, courier, outsider, price };
  }

  it("completes the successful purchase and escrow flow", async function () {
	const { market, seller, buyer, courier, price } = await deployFixture();

	await expect(market.connect(buyer).purchase({ value: price }))
	  .to.emit(market, "Purchased")
	  .withArgs(buyer.address, price);
	expect(await market.status()).to.equal(PAID);

	await expect(market.confirmOrder(courier.address))
	  .to.emit(market, "OrderConfirmed")
	  .withArgs(courier.address);
	expect(await market.status()).to.equal(CONFIRMED);

	await market.connect(courier).markInTransit();
	expect(await market.status()).to.equal(IN_TRANSIT);

	await market.connect(buyer).confirmDelivery();
	expect(await market.status()).to.equal(DELIVERED);

	const sellerBefore = await ethers.provider.getBalance(seller.address);
	await market.withdrawPayment();
	const sellerAfter = await ethers.provider.getBalance(seller.address);

	expect(await market.status()).to.equal(COMPLETED);
	expect(await market.paymentWithdrawn()).to.equal(true);
	expect(await ethers.provider.getBalance(await market.getAddress())).to.equal(0);
	expect(sellerAfter).to.be.gt(sellerBefore - ethers.parseEther("0.05"));
  });

  it("rejects an outsider confirming the order", async function () {
	const { market, buyer, courier, outsider, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });

	await expect(market.connect(outsider).confirmOrder(courier.address))
	  .to.be.revertedWith("Only seller");
	expect(await market.status()).to.equal(PAID);
  });

  it("rejects wrong payment without changing state or escrow balance", async function () {
	const { market, buyer } = await deployFixture();
	const contractAddress = await market.getAddress();

	await expect(market.connect(buyer).purchase({ value: 123 }))
	  .to.be.revertedWith("Exact payment required");
	expect(await market.status()).to.equal(CREATED);
	expect(await ethers.provider.getBalance(contractAddress)).to.equal(0);
  });

  it("prevents the seller from buying their own product", async function () {
	const { market, seller } = await deployFixture();

	await expect(market.connect(seller).purchase({ value: await market.price() }))
	  .to.be.revertedWith("Seller cannot buy");
	expect(await market.status()).to.equal(CREATED);
	expect(await ethers.provider.getBalance(await market.getAddress())).to.equal(0);
  });

  it("rejects zero-address and participant courier assignments without changing escrow", async function () {
	const { market, buyer, seller, price } = await deployFixture();
	const contractAddress = await market.getAddress();
	await market.connect(buyer).purchase({ value: price });

	await expect(market.confirmOrder(ethers.ZeroAddress)).to.be.revertedWith("Courier required");
	await expect(market.confirmOrder(buyer.address)).to.be.revertedWith("Buyer cannot be courier");
	await expect(market.confirmOrder(seller.address)).to.be.revertedWith("Seller cannot be courier");
	expect(await market.status()).to.equal(PAID);
	expect(await market.courier()).to.equal(ethers.ZeroAddress);
	expect(await ethers.provider.getBalance(contractAddress)).to.equal(price);
  });

  it("allows the buyer to cancel and receive a refund before confirmation", async function () {
	const { market, buyer, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });

	const buyerBefore = await ethers.provider.getBalance(buyer.address);
	await market.connect(buyer).cancelOrder();
	const buyerAfter = await ethers.provider.getBalance(buyer.address);

	expect(await market.status()).to.equal(CANCELLED);
	expect(await ethers.provider.getBalance(await market.getAddress())).to.equal(0);
	expect(buyerAfter).to.be.gt(buyerBefore);
  });

  it("prevents cancellation after seller confirmation", async function () {
	const { market, buyer, courier, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });
	await market.confirmOrder(courier.address);

	await expect(market.connect(buyer).cancelOrder())
	  .to.be.revertedWith("Can only cancel before confirmation");
	expect(await market.status()).to.equal(CONFIRMED);
  });

  it("prevents a courier from acting before assignment", async function () {
	const { market, courier, buyer, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });

	await expect(market.connect(courier).markInTransit())
	  .to.be.revertedWith("Only courier");
	expect(await market.status()).to.equal(PAID);
	expect(await ethers.provider.getBalance(await market.getAddress())).to.equal(price);
  });

  it("rejects an outsider confirming delivery and keeps escrow locked", async function () {
	const { market, buyer, courier, outsider, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });
	await market.confirmOrder(courier.address);
	await market.connect(courier).markInTransit();

	await expect(market.connect(outsider).confirmDelivery()).to.be.revertedWith("Only buyer");
	expect(await market.status()).to.equal(IN_TRANSIT);
	expect(await ethers.provider.getBalance(await market.getAddress())).to.equal(price);
  });

  it("prevents the courier from withdrawing the seller's payment", async function () {
	const { market, buyer, courier, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });
	await market.confirmOrder(courier.address);
	await market.connect(courier).markInTransit();
	await market.connect(buyer).confirmDelivery();

	await expect(market.connect(courier).withdrawPayment()).to.be.revertedWith("Only seller");
	expect(await market.status()).to.equal(DELIVERED);
	expect(await market.paymentWithdrawn()).to.equal(false);
	expect(await ethers.provider.getBalance(await market.getAddress())).to.equal(price);
  });

  it("prevents payment withdrawal twice", async function () {
	const { market, buyer, courier, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });
	await market.confirmOrder(courier.address);
	await market.connect(courier).markInTransit();
	await market.connect(buyer).confirmDelivery();

	await market.withdrawPayment();
	await expect(market.withdrawPayment()).to.be.revertedWith("Payment already withdrawn");
  });

  it("rejects repeated purchase attempts", async function () {
	const { market, buyer, outsider, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });

	await expect(market.connect(outsider).purchase({ value: price }))
	  .to.be.revertedWith("Not for sale");
	expect(await market.status()).to.equal(PAID);
	expect(await ethers.provider.getBalance(await market.getAddress())).to.equal(price);
  });

  it("does not allow a cancelled order to be resumed", async function () {
	const { market, buyer, seller, courier, price } = await deployFixture();
	await market.connect(buyer).purchase({ value: price });
	await market.connect(buyer).cancelOrder();

	await expect(market.confirmOrder(courier.address)).to.be.revertedWith("Order is not paid");
	await expect(market.connect(buyer).purchase({ value: price })).to.be.revertedWith("Not for sale");
	expect(await market.status()).to.equal(CANCELLED);
	expect(await market.buyer()).to.equal(buyer.address);
	expect(await market.courier()).to.equal(ethers.ZeroAddress);
	expect(await ethers.provider.getBalance(await market.getAddress())).to.equal(0);
  });
});
