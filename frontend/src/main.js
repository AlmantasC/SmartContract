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

function disableActions() {
  for (const id of ["purchaseButton", "cancelButton", "confirmButton", "transitButton", "deliveryButton", "withdrawButton"]) {
    elements[id].disabled = true;
  }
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
	if (isRpcUnavailable(error)) elements.network.textContent = "Local RPC unavailable";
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
  if (!contract || !provider) return;
  try {
	const network = await provider.getNetwork();
	if (Number(network.chainId) !== savedDeployment.chainId) {
	  disableActions();
	  setMessage("Wrong network. Connect to Hardhat Local (chain ID 31337).", "warning");
	  return;
	}

	const result = await contract.getOrder();
	const status = Number(result.orderStatus);

	elements.product.textContent = result.product;
	elements.price.textContent = `${formatEther(result.orderPrice)} ETH`;
	elements.seller.textContent = shortAddress(result.sellerAddress);
	elements.buyer.textContent = shortAddress(result.buyerAddress);
	elements.courier.textContent = shortAddress(result.courierAddress);
	elements.withdrawn.textContent = result.withdrawn ? "Yes" : "No";
	elements.statusBadge.textContent = STATUS_NAMES[status] || `Unknown (${status})`;

	const isSeller = sameAddress(account, result.sellerAddress);
	const isBuyer = sameAddress(account, result.buyerAddress);
	const isCourier = sameAddress(account, result.courierAddress);

	elements.purchaseButton.disabled = !account || status !== 0;
	elements.cancelButton.disabled = !isBuyer || status !== 1;
	elements.confirmButton.disabled = !isSeller || status !== 1;
	elements.transitButton.disabled = !isCourier || status !== 2;
	elements.deliveryButton.disabled = !isBuyer || status !== 3;
	elements.withdrawButton.disabled = !isSeller || status !== 4 || result.withdrawn;
	setMessage("Order data refreshed.", "success");
  } catch (error) {
	disableActions();
	if (isRpcUnavailable(error)) elements.network.textContent = "Local RPC unavailable";
	setMessage(readError(error), "error");
  }
}

async function execute(action) {
  if (!contract) {
	setMessage("Connect your wallet to open the deployed order first.", "error");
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
	if (isRpcUnavailable(error)) {
	  disableActions();
	  elements.network.textContent = "Local RPC unavailable";
	}
	setMessage(readError(error), "error");
  }
}

function isRpcUnavailable(error) {
  const message = [
	error?.message,
	error?.shortMessage,
	error?.info?.error?.message,
	error?.error?.message,
	error?.cause?.message,
  ].filter(Boolean).join(" ").toLowerCase();
  return /failed to fetch|network error|could not detect network|econnrefused|connection refused|could not connect|timed? out/.test(message);
}

function readError(error) {
  const code = error?.code ?? error?.info?.error?.code ?? error?.error?.code;
  if (code === 4001 || code === "ACTION_REJECTED") {
    return "Request rejected in MetaMask. No transaction was sent.";
  }
  if (code === -32002) {
    return "A MetaMask request is already pending. Open MetaMask and finish or cancel it.";
  }
  if (code === 4900 || code === 4901) {
    return "MetaMask is disconnected from this network. Reconnect the wallet and try again.";
  }
  if (isRpcUnavailable(error)) {
    return "Cannot reach Hardhat Local at 127.0.0.1:8545. Start the local node with npm run node and keep it running.";
  }
  if (error?.reason) return `Contract rejected the action: ${error.reason}`;
  return error?.shortMessage || error?.info?.error?.message || error?.message || "Unexpected error. Check MetaMask and the local node.";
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

async function handleAccountsChanged(accounts) {
  account = accounts[0] || null;
  elements.account.textContent = account ? shortAddress(account) : "Not connected";
  if (!provider) return;

  try {
	signer = account ? await provider.getSigner() : null;
	if (contract) contract = contract.connect(signer || provider);
	await updateNetwork();
	if (contract) await refreshOrder();
	if (!account) setMessage("Wallet disconnected. Connect MetaMask to continue.", "warning");
  } catch (error) {
	disableActions();
	if (isRpcUnavailable(error)) elements.network.textContent = "Local RPC unavailable";
	setMessage(readError(error), "error");
  }
}

async function handleChainChanged() {
  try {
	provider = new BrowserProvider(window.ethereum);
	signer = account ? await provider.getSigner() : null;
	if (contract) contract = contract.connect(signer || provider);
	await updateNetwork();
	if (contract) await refreshOrder();
  } catch (error) {
	disableActions();
	if (isRpcUnavailable(error)) elements.network.textContent = "Local RPC unavailable";
	setMessage(readError(error), "error");
  }
}

if (window.ethereum) {
  window.ethereum.on("accountsChanged", (accounts) => handleAccountsChanged(accounts));
  window.ethereum.on("chainChanged", handleChainChanged);
}
