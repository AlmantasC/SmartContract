import "./styles.css";
import { BrowserProvider, Contract, formatEther, isAddress } from "ethers";
import abi from "./abi.json";
import savedDeployment from "./deployment.json";

const STATUS_NAMES = ["Created", "Paid", "Confirmed", "In transit", "Delivered", "Completed", "Cancelled"];

let provider;
let signer;
let account;
let contract;

const app = document.querySelector("#app");
app.innerHTML = `
  <main class="shell">
	<header class="topbar">
	  <div>
		<p class="eyebrow">Ethereum marketplace</p>
		<h1>Escrow order</h1>
	  </div>
	  <button id="connectButton" class="primary">Connect & open order</button>
	</header>

	<section class="network-grid">
	  <article class="card"><span>Account</span><strong id="account">Not connected</strong></article>
	  <article class="card"><span>Network</span><strong id="network">Unknown</strong></article>
	  <article class="card"><span>Contract</span><strong id="contractAddress">-</strong></article>
	</section>

	<div id="message" class="message" role="status"></div>

	<section class="layout">
	  <article class="card details">
		<div class="card-heading"><h2>Order details</h2><span id="statusBadge" class="badge">-</span></div>
		<dl>
		  <div><dt>Product</dt><dd id="product">-</dd></div>
		  <div><dt>Price</dt><dd id="price">-</dd></div>
		  <div><dt>Seller</dt><dd id="seller">-</dd></div>
		  <div><dt>Buyer</dt><dd id="buyer">-</dd></div>
		  <div><dt>Courier</dt><dd id="courier">-</dd></div>
		  <div><dt>Payment withdrawn</dt><dd id="withdrawn">-</dd></div>
		</dl>
		<button id="refreshButton" class="secondary">Refresh data</button>
	  </article>

	  <article class="card actions">
		<h2>Actions</h2>
		<div class="action-group">
		  <button id="purchaseButton" class="primary full" disabled>Purchase</button>
		  <button id="cancelButton" class="danger full" disabled>Cancel & refund</button>
		</div>

		<label>Courier address
		  <input id="courierInput" placeholder="0x..." />
		</label>
		<button id="confirmButton" class="primary full" disabled>Confirm order & assign courier</button>

		<div class="action-group">
		  <button id="transitButton" class="primary full" disabled>Mark in transit</button>
		  <button id="deliveryButton" class="primary full" disabled>Confirm delivery</button>
		  <button id="withdrawButton" class="primary full" disabled>Withdraw payment</button>
		</div>
	  </article>
	</section>
  </main>
`;

const elements = Object.fromEntries([
  "connectButton", "account", "network", "contractAddress", "message", "statusBadge",
  "product", "price", "seller", "buyer", "courier", "withdrawn", "refreshButton",
  "purchaseButton", "cancelButton", "courierInput",
  "confirmButton", "transitButton", "deliveryButton", "withdrawButton"
].map((id) => [id, document.getElementById(id)]));

function setMessage(text, kind = "") {
  elements.message.textContent = text;
  elements.message.className = `message ${kind}`.trim();
}

function shortAddress(value) {
  return value && value !== "0x0000000000000000000000000000000000000000"
	? `${value.slice(0, 6)}...${value.slice(-4)}`
	: "-";
}

function sameAddress(left, right) {
  return left && right && left.toLowerCase() === right.toLowerCase();
}

async function connect() {
  if (!window.ethereum) {
	setMessage("MetaMask is not installed.", "error");
	return;
  }

  try {
	setMessage("Connecting to Hardhat Local...");
	await selectHardhatNetwork();
	provider = new BrowserProvider(window.ethereum);
	const accounts = await provider.send("eth_requestAccounts", []);
	signer = await provider.getSigner();
	account = accounts[0];
	await updateNetwork();
	await loadContract();
  } catch (error) {
	setMessage(readError(error), "error");
  }
}

async function updateNetwork() {
  if (!provider) return;
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);
  elements.network.textContent = chainId === 31337
	? "Hardhat Local (31337)"
	: `${network.name} (${chainId})`;
  elements.network.className = chainId === 31337 ? "connected" : "warning";
  elements.account.textContent = account ? shortAddress(account) : "Not connected";
}

async function loadContract() {
  const address = savedDeployment.address;
  if (!isAddress(address) || address === "0x0000000000000000000000000000000000000000") {
	setMessage("Deploy the contract locally first: npm run deploy:localhost", "error");
	return;
  }
  if (!provider) {
	setMessage("Connect your wallet first.", "error");
	return;
  }

  contract = new Contract(address, abi, signer || provider);
  elements.contractAddress.textContent = shortAddress(address);
  await refreshOrder();
}

async function refreshOrder() {
  if (!contract) return;
  try {
	const result = await contract.getOrder();
	const status = Number(result.orderStatus);

	elements.product.textContent = result.product;
	elements.price.textContent = `${formatEther(result.orderPrice)} ETH`;
	elements.seller.textContent = shortAddress(result.sellerAddress);
	elements.buyer.textContent = shortAddress(result.buyerAddress);
	elements.courier.textContent = shortAddress(result.courierAddress);
	elements.withdrawn.textContent = result.withdrawn ? "Yes" : "No";
	elements.statusBadge.textContent = STATUS_NAMES[status] || `Unknown (${status})`;

	const network = await provider.getNetwork();
	const wrongNetwork = Number(network.chainId) !== savedDeployment.chainId;
	const isSeller = sameAddress(account, result.sellerAddress);
	const isBuyer = sameAddress(account, result.buyerAddress);
	const isCourier = sameAddress(account, result.courierAddress);

	elements.purchaseButton.disabled = wrongNetwork || !account || status !== 0;
	elements.cancelButton.disabled = wrongNetwork || !isBuyer || status !== 1;
	elements.confirmButton.disabled = wrongNetwork || !isSeller || status !== 1;
	elements.transitButton.disabled = wrongNetwork || !isCourier || status !== 2;
	elements.deliveryButton.disabled = wrongNetwork || !isBuyer || status !== 3;
	elements.withdrawButton.disabled = wrongNetwork || !isSeller || status !== 4 || result.withdrawn;
	setMessage("Order data refreshed.", "success");
  } catch (error) {
	setMessage(readError(error), "error");
  }
}

async function execute(action) {
  if (!contract) {
	setMessage("Load a contract first.", "error");
	return;
  }

  try {
	setMessage("Waiting for MetaMask confirmation...");
	const transaction = await action();
	setMessage(`Transaction submitted: ${transaction.hash.slice(0, 12)}... Waiting for confirmation...`);
	await transaction.wait();
	setMessage("Transaction confirmed. Updating order data...", "success");
	await refreshOrder();
  } catch (error) {
	setMessage(readError(error), "error");
  }
}

function readError(error) {
  return error?.reason || error?.shortMessage || error?.info?.error?.message || error?.message || "Unknown error";
}

async function selectHardhatNetwork() {
  const chainId = "0x7a69";
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (error) {
    if (error.code !== 4902) throw error;
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId,
        chainName: "Hardhat Local",
        nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        rpcUrls: ["http://127.0.0.1:8545"],
      }],
    });
  }
}

elements.connectButton.addEventListener("click", connect);
elements.refreshButton.addEventListener("click", refreshOrder);
elements.purchaseButton.addEventListener("click", () => execute(async () => {
  const price = await contract.price();
  return contract.purchase({ value: price });
}));
elements.cancelButton.addEventListener("click", () => execute(() => contract.cancelOrder()));
elements.confirmButton.addEventListener("click", () => {
  const courier = elements.courierInput.value.trim();
  if (!isAddress(courier)) {
	setMessage("Enter a valid courier address.", "error");
	return;
  }
  execute(() => contract.confirmOrder(courier));
});
elements.transitButton.addEventListener("click", () => execute(() => contract.markInTransit()));
elements.deliveryButton.addEventListener("click", () => execute(() => contract.confirmDelivery()));
elements.withdrawButton.addEventListener("click", () => execute(() => contract.withdrawPayment()));

if (window.ethereum) {
  window.ethereum.on("accountsChanged", (accounts) => {
	account = accounts[0] || null;
	elements.account.textContent = account ? shortAddress(account) : "Not connected";
	if (account) provider.getSigner().then((nextSigner) => {
	  signer = nextSigner;
	  if (contract) {
		contract = contract.connect(nextSigner);
		refreshOrder();
	  }
	});
	else setMessage("MetaMask account disconnected.");
  });
  window.ethereum.on("chainChanged", async () => {
    provider = new BrowserProvider(window.ethereum);
    if (account) {
      signer = await provider.getSigner();
      if (contract) contract = contract.connect(signer);
    }
    await updateNetwork();
    if (contract) await refreshOrder();
  });
}
