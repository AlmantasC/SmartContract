const hre = require("hardhat");

async function main() {
  const [seller] = await hre.ethers.getSigners();
  const productName = "Lithuanian wool jacket";
  const price = hre.ethers.parseEther("1");

  const EscrowMarketplace = await hre.ethers.getContractFactory("EscrowMarketplace", seller);
  const marketplace = await EscrowMarketplace.deploy(productName, price);
  await marketplace.waitForDeployment();

  console.log("EscrowMarketplace deployed to:", await marketplace.getAddress());
  console.log("Seller:", await seller.getAddress());
  console.log("Product:", productName);
  console.log("Price (wei):", price.toString());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
