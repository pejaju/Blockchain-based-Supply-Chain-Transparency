import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_ORIGIN = 102;
const ERR_INVALID_METADATA = 103;
const ERR_INVALID_CATEGORY = 107;
const ERR_INVALID_BATCH_SIZE = 110;
const ERR_INVALID_EXPIRY = 111;
const ERR_INVALID_LOCATION = 112;
const ERR_INVALID_CURRENCY = 113;
const ERR_INVALID_PRICE = 114;
const ERR_INVALID_MIN_QUANTITY = 118;
const ERR_INVALID_MAX_QUANTITY = 119;
const ERR_INVALID_CERTIFICATION = 124;
const ERR_PRODUCT_ALREADY_EXISTS = 105;
const ERR_PRODUCT_NOT_FOUND = 106;
const ERR_MAX_PRODUCTS_EXCEEDED = 116;
const ERR_INVALID_UPDATE_PARAM = 115;
const ERR_AUTHORITY_NOT_VERIFIED = 117;

interface Product {
  origin: string;
  metadata: string;
  category: string;
  status: boolean;
  owner: string;
  batchSize: number;
  expiry: number;
  location: string;
  currency: string;
  price: number;
  timestamp: number;
  creator: string;
  minQuantity: number;
  maxQuantity: number;
  supplier: string;
  manufacturer: string;
  distributor: string;
  retailer: string;
  certification: string;
}

interface ProductUpdate {
  updateOrigin: string;
  updateMetadata: string;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class ProductRegistryMock {
  state: {
    nextProductId: number;
    maxProducts: number;
    registrationFee: number;
    authorityContract: string | null;
    products: Map<number, Product>;
    productUpdates: Map<number, ProductUpdate>;
    productsByOrigin: Map<string, number>;
  } = {
    nextProductId: 0,
    maxProducts: 1000000,
    registrationFee: 500,
    authorityContract: null,
    products: new Map(),
    productUpdates: new Map(),
    productsByOrigin: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  authorities: Set<string> = new Set(["ST1TEST"]);
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextProductId: 0,
      maxProducts: 1000000,
      registrationFee: 500,
      authorityContract: null,
      products: new Map(),
      productUpdates: new Map(),
      productsByOrigin: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.authorities = new Set(["ST1TEST"]);
    this.stxTransfers = [];
  }

  isVerifiedAuthority(principal: string): Result<boolean> {
    return { ok: true, value: this.authorities.has(principal) };
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: false };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setRegistrationFee(newFee: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.registrationFee = newFee;
    return { ok: true, value: true };
  }

  registerProduct(
    origin: string,
    metadata: string,
    category: string,
    batchSize: number,
    expiry: number,
    location: string,
    currency: string,
    price: number,
    minQuantity: number,
    maxQuantity: number,
    supplier: string,
    manufacturer: string,
    distributor: string,
    retailer: string,
    certification: string
  ): Result<number> {
    if (this.state.nextProductId >= this.state.maxProducts) return { ok: false, value: ERR_MAX_PRODUCTS_EXCEEDED };
    if (!origin || origin.length > 100) return { ok: false, value: ERR_INVALID_ORIGIN };
    if (metadata.length > 256) return { ok: false, value: ERR_INVALID_METADATA };
    if (!category || category.length > 50) return { ok: false, value: ERR_INVALID_CATEGORY };
    if (batchSize <= 0) return { ok: false, value: ERR_INVALID_BATCH_SIZE };
    if (expiry <= this.blockHeight) return { ok: false, value: ERR_INVALID_EXPIRY };
    if (!location || location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (!["STX", "USD", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (price <= 0) return { ok: false, value: ERR_INVALID_PRICE };
    if (minQuantity <= 0) return { ok: false, value: ERR_INVALID_MIN_QUANTITY };
    if (maxQuantity <= 0) return { ok: false, value: ERR_INVALID_MAX_QUANTITY };
    if (certification.length > 100) return { ok: false, value: ERR_INVALID_CERTIFICATION };
    if (!this.isVerifiedAuthority(this.caller).value) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.state.productsByOrigin.has(origin)) return { ok: false, value: ERR_PRODUCT_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.registrationFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextProductId;
    const product: Product = {
      origin,
      metadata,
      category,
      status: true,
      owner: this.caller,
      batchSize,
      expiry,
      location,
      currency,
      price,
      timestamp: this.blockHeight,
      creator: this.caller,
      minQuantity,
      maxQuantity,
      supplier,
      manufacturer,
      distributor,
      retailer,
      certification,
    };
    this.state.products.set(id, product);
    this.state.productsByOrigin.set(origin, id);
    this.state.nextProductId++;
    return { ok: true, value: id };
  }

  getProduct(id: number): Product | null {
    return this.state.products.get(id) || null;
  }

  updateProduct(id: number, updateOrigin: string, updateMetadata: string): Result<boolean> {
    const product = this.state.products.get(id);
    if (!product) return { ok: false, value: false };
    if (product.creator !== this.caller) return { ok: false, value: false };
    if (!updateOrigin || updateOrigin.length > 100) return { ok: false, value: false };
    if (updateMetadata.length > 256) return { ok: false, value: false };
    if (this.state.productsByOrigin.has(updateOrigin) && this.state.productsByOrigin.get(updateOrigin) !== id) {
      return { ok: false, value: false };
    }

    const updated: Product = {
      ...product,
      origin: updateOrigin,
      metadata: updateMetadata,
      timestamp: this.blockHeight,
    };
    this.state.products.set(id, updated);
    this.state.productsByOrigin.delete(product.origin);
    this.state.productsByOrigin.set(updateOrigin, id);
    this.state.productUpdates.set(id, {
      updateOrigin,
      updateMetadata,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  getProductCount(): Result<number> {
    return { ok: true, value: this.state.nextProductId };
  }

  checkProductExistence(origin: string): Result<boolean> {
    return { ok: true, value: this.state.productsByOrigin.has(origin) };
  }
}

describe("ProductRegistry", () => {
  let contract: ProductRegistryMock;

  beforeEach(() => {
    contract = new ProductRegistryMock();
    contract.reset();
  });

  it("registers a product successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerProduct(
      "Origin1",
      "Meta1",
      "Cat1",
      100,
      1000,
      "Loc1",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert1"
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const product = contract.getProduct(0);
    expect(product?.origin).toBe("Origin1");
    expect(product?.metadata).toBe("Meta1");
    expect(product?.category).toBe("Cat1");
    expect(product?.batchSize).toBe(100);
    expect(product?.expiry).toBe(1000);
    expect(product?.location).toBe("Loc1");
    expect(product?.currency).toBe("STX");
    expect(product?.price).toBe(50);
    expect(product?.minQuantity).toBe(10);
    expect(product?.maxQuantity).toBe(1000);
    expect(product?.supplier).toBe("STSUP");
    expect(product?.manufacturer).toBe("STMAN");
    expect(product?.distributor).toBe("STDIS");
    expect(product?.retailer).toBe("STRET");
    expect(product?.certification).toBe("Cert1");
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate product origins", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerProduct(
      "Origin1",
      "Meta1",
      "Cat1",
      100,
      1000,
      "Loc1",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert1"
    );
    const result = contract.registerProduct(
      "Origin1",
      "Meta2",
      "Cat2",
      200,
      2000,
      "Loc2",
      "USD",
      100,
      20,
      2000,
      "STSUP2",
      "STMAN2",
      "STDIS2",
      "STRET2",
      "Cert2"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PRODUCT_ALREADY_EXISTS);
  });

  it("rejects non-authorized caller", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.caller = "ST2FAKE";
    contract.authorities = new Set();
    const result = contract.registerProduct(
      "Origin2",
      "Meta2",
      "Cat2",
      100,
      1000,
      "Loc2",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert2"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects product registration without authority contract", () => {
    const result = contract.registerProduct(
      "NoAuth",
      "Meta",
      "Cat",
      100,
      1000,
      "Loc",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid origin", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerProduct(
      "",
      "Meta",
      "Cat",
      100,
      1000,
      "Loc",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_ORIGIN);
  });

  it("rejects invalid batch size", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerProduct(
      "Origin",
      "Meta",
      "Cat",
      0,
      1000,
      "Loc",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_BATCH_SIZE);
  });

  it("rejects invalid currency", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerProduct(
      "Origin",
      "Meta",
      "Cat",
      100,
      1000,
      "Loc",
      "INVALID",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CURRENCY);
  });

  it("updates a product successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerProduct(
      "OldOrigin",
      "OldMeta",
      "Cat",
      100,
      1000,
      "Loc",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    const result = contract.updateProduct(0, "NewOrigin", "NewMeta");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const product = contract.getProduct(0);
    expect(product?.origin).toBe("NewOrigin");
    expect(product?.metadata).toBe("NewMeta");
    const update = contract.state.productUpdates.get(0);
    expect(update?.updateOrigin).toBe("NewOrigin");
    expect(update?.updateMetadata).toBe("NewMeta");
    expect(update?.updater).toBe("ST1TEST");
  });

  it("rejects update for non-existent product", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.updateProduct(99, "NewOrigin", "NewMeta");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects update by non-creator", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerProduct(
      "Origin",
      "Meta",
      "Cat",
      100,
      1000,
      "Loc",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    contract.caller = "ST3FAKE";
    const result = contract.updateProduct(0, "NewOrigin", "NewMeta");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("sets registration fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setRegistrationFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.registrationFee).toBe(1000);
    contract.registerProduct(
      "Origin",
      "Meta",
      "Cat",
      100,
      1000,
      "Loc",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects registration fee change without authority contract", () => {
    const result = contract.setRegistrationFee(1000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("returns correct product count", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerProduct(
      "Origin1",
      "Meta1",
      "Cat1",
      100,
      1000,
      "Loc1",
      "STX",
      50,
      10,
      1000,
      "STSUP1",
      "STMAN1",
      "STDIS1",
      "STRET1",
      "Cert1"
    );
    contract.registerProduct(
      "Origin2",
      "Meta2",
      "Cat2",
      200,
      2000,
      "Loc2",
      "USD",
      100,
      20,
      2000,
      "STSUP2",
      "STMAN2",
      "STDIS2",
      "STRET2",
      "Cert2"
    );
    const result = contract.getProductCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks product existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerProduct(
      "Origin",
      "Meta",
      "Cat",
      100,
      1000,
      "Loc",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    const result = contract.checkProductExistence("Origin");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkProductExistence("NonExistent");
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("parses product parameters with Clarity types", () => {
    const origin = stringAsciiCV("Origin");
    const batchSize = uintCV(100);
    const price = uintCV(50);
    expect(origin.value).toBe("Origin");
    expect(batchSize.value).toEqual(BigInt(100));
    expect(price.value).toEqual(BigInt(50));
  });

  it("rejects product registration with empty origin", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerProduct(
      "",
      "Meta",
      "Cat",
      100,
      1000,
      "Loc",
      "STX",
      50,
      10,
      1000,
      "STSUP",
      "STMAN",
      "STDIS",
      "STRET",
      "Cert"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_ORIGIN);
  });

  it("rejects product registration with max products exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxProducts = 1;
    contract.registerProduct(
      "Origin1",
      "Meta1",
      "Cat1",
      100,
      1000,
      "Loc1",
      "STX",
      50,
      10,
      1000,
      "STSUP1",
      "STMAN1",
      "STDIS1",
      "STRET1",
      "Cert1"
    );
    const result = contract.registerProduct(
      "Origin2",
      "Meta2",
      "Cat2",
      200,
      2000,
      "Loc2",
      "USD",
      100,
      20,
      2000,
      "STSUP2",
      "STMAN2",
      "STDIS2",
      "STRET2",
      "Cert2"
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_PRODUCTS_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });
});