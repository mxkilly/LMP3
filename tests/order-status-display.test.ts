import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  CUSTOMER_ORDER_STATUS,
  customerPaymentStatusLabel,
  orderStageState,
} from "../src/lib/orderDisplay.ts";
import { customerPaymentMethodLabel } from "../src/lib/paymentDisplay.ts";

async function source(path: string): Promise<string> {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("customer order statuses have the approved labels and descriptions", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(CUSTOMER_ORDER_STATUS).map(([status, value]) => [status, value.label])),
    {
      PENDING: "Order Placed / Awaiting Confirmation",
      CONFIRMED: "Confirmed",
      PROCESSING: "Processing",
      SHIPPED: "Shipped",
      DELIVERED: "Delivered",
      CANCELLED: "Cancelled",
    }
  );
  assert.equal(CUSTOMER_ORDER_STATUS.PROCESSING.description, "We're preparing your order for shipment.");
});

test("processing progress distinguishes completed, current, and upcoming stages", () => {
  assert.equal(orderStageState("PROCESSING", "PENDING"), "completed");
  assert.equal(orderStageState("PROCESSING", "CONFIRMED"), "completed");
  assert.equal(orderStageState("PROCESSING", "PROCESSING"), "current");
  assert.equal(orderStageState("PROCESSING", "SHIPPED"), "upcoming");
  assert.equal(orderStageState("PROCESSING", "DELIVERED"), "upcoming");
});

test("customer payment labels remain provider-neutral and payment states are friendly", () => {
  assert.equal(customerPaymentMethodLabel("cash"), "Pay on Delivery");
  assert.equal(customerPaymentMethodLabel("paystack"), "Online Payment");
  assert.equal(customerPaymentStatusLabel("PENDING"), "Payment Pending");
  assert.equal(customerPaymentStatusLabel("PAID"), "Paid");
  assert.equal(customerPaymentStatusLabel("REFUND_PENDING"), "Refund Pending");
  assert.equal(customerPaymentStatusLabel("REFUNDED"), "Refunded");
  assert.equal(customerPaymentStatusLabel("FAILED"), "Failed");
});

test("account detail and guest tracking use the same shared progress component", async () => {
  const [detail, tracking] = await Promise.all([
    source("src/app/(store)/account/orders/[orderNumber]/page.tsx"),
    source("src/app/(store)/track/[orderNumber]/page.tsx"),
  ]);
  assert.match(detail, /OrderProgressTracker status=\{order\.status\}/);
  assert.match(tracking, /OrderProgressTracker status=\{order\.status\}/);
  assert.doesNotMatch(detail + tracking, /const STATUS_STEPS|const STATUS_INFO|const STATUS_ORDER/);
});

test("guest tracking preserves signed access and limits guessed-order responses", async () => {
  const route = await source("src/app/api/orders/[orderNumber]/route.ts");
  assert.match(route, /verifyOrderAccessToken\(orderNumber, token\)/);
  assert.match(route, /Boolean\(session\?\.userId && order\.userId === session\.userId\)/);
  const limited = route.slice(route.indexOf("if (!hasPrivateAccess)"), route.indexOf("const { userId:"));
  assert.match(limited, /limited: true/);
  assert.doesNotMatch(limited, /name:|phone:|address:|items:|total:|paymentMethod:|notes:|cancelReason:/);
});

test("order detail and tracking render from order APIs without cart state", async () => {
  const [detail, tracking] = await Promise.all([
    source("src/app/(store)/account/orders/[orderNumber]/page.tsx"),
    source("src/app/(store)/track/[orderNumber]/page.tsx"),
  ]);
  assert.match(detail, /fetch\(`\/api\/account\/orders\//);
  assert.match(tracking, /fetch\(`\/api\/orders\//);
  assert.doesNotMatch(detail + tracking, /useCart|items\.length === 0|router\.replace\("\/cart"\)/);
});

test("order cards expose required actions and the progress tracker stacks on mobile", async () => {
  const [list, display] = await Promise.all([
    source("src/app/(store)/account/orders/page.tsx"),
    source("src/components/orders/OrderStatusDisplay.tsx"),
  ]);
  assert.match(list, />\s*View Order\s*</);
  assert.match(list, />\s*Track Order\s*</);
  assert.match(list, /Date placed/);
  assert.match(list, /Payment method/);
  assert.match(display, /grid-cols-1 gap-2 sm:grid-cols-5/);
  assert.match(display, /min-w-0/);
  assert.doesNotMatch(display, /overflow-x-auto|min-w-\[/);
});

test("Admin order choices come from canonical commerce lifecycle constants", async () => {
  const admin = await source("src/app/admin/orders/page.tsx");
  assert.match(admin, /const STATUSES = \[\.\.\.ORDER_STATUSES\]/);
  assert.match(admin, /canTransitionOrder/);
  assert.match(admin, /canTransitionPayment/);
});
