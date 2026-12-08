import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("TestUSDCModule", (m) => {
  const initialOwner = m.getParameter("initialOwner");
  const testUSDC = m.contract("TestUSDC", [initialOwner]);
  return { testUSDC };
});
