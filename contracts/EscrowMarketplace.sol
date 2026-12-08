// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract EscrowMarketplace {
	enum Status {
		Created,
		Paid,
		Confirmed,
		InTransit,
		Delivered,
		Completed,
		Cancelled
	}

	address public immutable seller;
	address public buyer;
	address public courier;

	string public productName;
	uint256 public price;
	Status public status;
	bool public paymentWithdrawn;

	event Purchased(address indexed buyer, uint256 amount);
	event OrderConfirmed(address indexed courier);
	event DeliveryStarted(address indexed courier);
	event DeliveryConfirmed(address indexed buyer);
	event PaymentWithdrawn(address indexed seller, uint256 amount);
	event OrderCancelled(address indexed buyer, uint256 amount);

	constructor(string memory _productName, uint256 _price) {
		require(bytes(_productName).length > 0, "Product name required");
		require(_price > 0, "Price must be positive");

		seller = msg.sender;
		productName = _productName;
		price = _price;
		status = Status.Created;
	}

	modifier onlySeller() {
		require(msg.sender == seller, "Only seller");
		_;
	}

	modifier onlyBuyer() {
		require(msg.sender == buyer, "Only buyer");
		_;
	}

	modifier onlyCourier() {
		require(msg.sender == courier, "Only courier");
		_;
	}

	function purchase() external payable {
		require(status == Status.Created, "Not for sale");
		require(msg.sender != seller, "Seller cannot buy");
		require(msg.value == price, "Exact payment required");

		buyer = msg.sender;
		status = Status.Paid;
		emit Purchased(msg.sender, msg.value);
	}

	function confirmOrder(address _courier) external onlySeller {
		require(status == Status.Paid, "Order is not paid");
		require(_courier != address(0), "Courier required");
		require(_courier != seller, "Seller cannot be courier");
		require(_courier != buyer, "Buyer cannot be courier");

		courier = _courier;
		status = Status.Confirmed;
		emit OrderConfirmed(_courier);
	}

	function markInTransit() external onlyCourier {
		require(status == Status.Confirmed, "Order is not confirmed");
		status = Status.InTransit;
		emit DeliveryStarted(msg.sender);
	}

	function confirmDelivery() external onlyBuyer {
		require(status == Status.InTransit, "Courier has not started delivery");
		status = Status.Delivered;
		emit DeliveryConfirmed(msg.sender);
	}

	function withdrawPayment() external onlySeller {
		require(!paymentWithdrawn, "Payment already withdrawn");
		require(status == Status.Delivered, "Delivery not confirmed");

		paymentWithdrawn = true;
		status = Status.Completed;
		emit PaymentWithdrawn(seller, price);

		(bool sent, ) = seller.call{value: price}("");
		require(sent, "Payment transfer failed");
	}

	function cancelOrder() external onlyBuyer {
		require(status == Status.Paid, "Can only cancel before confirmation");

		uint256 refund = price;
		status = Status.Cancelled;
		emit OrderCancelled(buyer, refund);

		(bool sent, ) = buyer.call{value: refund}("");
		require(sent, "Refund transfer failed");
	}

	function getOrder()
		external
		view
		returns (
			address sellerAddress,
			address buyerAddress,
			address courierAddress,
			string memory product,
			uint256 orderPrice,
			Status orderStatus,
			bool withdrawn
		)
	{
		return (seller, buyer, courier, productName, price, status, paymentWithdrawn);
	}
}
