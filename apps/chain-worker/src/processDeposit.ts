import { Prisma, prisma } from "db";

export interface DepositEvent {
  userId: string;
  chainId: number;
  txHash: string;
  logIndex: number;
  amountMicro: bigint;
  blockNumber: bigint;
  asset: string;
}

export async function processDepositEvent(event: DepositEvent) {
  if (event.amountMicro <= 0n) return { credited: false, balanceAfter: null };

  return prisma.$transaction(async (tx) => {
    const inserted = await tx.deposit.createMany({
      data: [{
        userId: event.userId,
        chainId: event.chainId,
        txHash: event.txHash.toLowerCase(),
        logIndex: event.logIndex,
        amountMicro: event.amountMicro,
        blockNumber: event.blockNumber,
      }],
      skipDuplicates: true,
    });
    if (inserted.count === 0) return { credited: false, balanceAfter: null };
    
    const balance = await tx.balance.upsert({
      where: { userId_asset: { userId: event.userId, asset: event.asset } },
      create: {
        userId: event.userId,
        asset: event.asset,
        availableMicro: event.amountMicro,
      },
      update: { availableMicro: { increment: event.amountMicro } },
    });

    // Bridge on-chain tUSDC (6 decimals) to trading balance User.usdBalance (cents)
    const cents = Number(event.amountMicro / 10_000n);
    if (cents > 0) {
      await tx.user.update({
        where: { id: event.userId },
        data: { usdBalance: { increment: cents } },
      });
    }
    await tx.ledgerEntry.create({
      data: {
        userId: event.userId,
        asset: event.asset,
        deltaMicro: event.amountMicro,
        kind: "DEPOSIT",
        refType: "CHAIN_EVENT",
        refId: `${event.chainId}:${event.txHash.toLowerCase()}:${event.logIndex}`,
        balanceAfter: balance.availableMicro,
      },
    });
    // A faucet request is only bookkeeping; deposits from ordinary ERC-20
    // transfers work through the exact same path.
    await tx.faucetRequest.updateMany({
      where: { userId: event.userId, txHash: { equals: event.txHash, mode: "insensitive" } },
      data: { status: "CONFIRMED" },
    });
    return { credited: true, balanceAfter: balance.availableMicro };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
