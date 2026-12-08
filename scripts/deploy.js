const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [seller] = await hre.ethers.getSigners();
  const productName = "Lithuanian wool jacket";
  const price = hre.ethers.parseEther("1");

  const EscrowMarketplace = await hre.ethers.getContractFactory("EscrowMarketplace", seller);
  const marketplace = await EscrowMarketplace.deploy(productName, price);
  await marketplace.waitForDeployment();

  const address = await marketplace.getAddress();
  const artifact = await hre.artifacts.readArtifact("EscrowMarketplace");
  const frontendDir = path.join(__dirname, "..", "frontend", "src");
  fs.mkdirSync(frontendDir, { recursive: true });
  fs.writeFileSync(path.join(frontendDir, "abi.json"), JSON.stringify(artifact.abi, null, 2));
  fs.writeFileSync(
    path.join(frontendDir, "deployment.json"),
    JSON.stringify({ address, chainId: 31337, network: "localhost" }, null, 2)
  );

  console.log("EscrowMarketplace deployed to:", address);
  console.log("Seller:", await seller.getAddress());
  console.log("Product:", productName);
  console.log("Price (wei):", price.toString());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
