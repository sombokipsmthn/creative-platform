import { db } from '@/db';
import { contracts, contractTemplates, contractEvents } from '@/db/schema';
import { eq, and, or, ilike, desc, sql } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { generateContractNumber } from '@/lib/utils'; // We'll create this helper if it doesn't exist

// Helper to get current user ID from Better Auth (assuming we have a helper)
import getCurrentUser from '@/lib/auth/get-current-user';
import { publishActivity } from '@/lib/activity/service';

// Contracts API functions

type ContractInput = {
  clientId?: string;
  projectId?: string | null;
  quoteId?: string | null;
  templateId?: string | null;
  title?: string;
  status?: string;
  content?: string;
  currency?: string;
  totalAmount?: number | null;
  expiresAt?: Date | null;
};

type NewContractInput = ContractInput & {
  clientId: string;
  title: string;
};

type ContractTemplateInput = {
  name?: string;
  description?: string;
  category?: string;
  documentType?: string;
  content?: string;
  variables?: string[];
  isSystemTemplate?: boolean;
  isActive?: boolean;
};

export async function fetchContracts({ search, status, clientId, limit = 50, offset = 0 }: {
  search?: string;
  status?: string;
  clientId?: string;
  limit?: number;
  offset?: number;
}, authenticatedUserId?: string) {
  const userId = authenticatedUserId ?? (await getCurrentUser())?.id;
  if (!userId) throw new Error("Unauthenticated");
  if (!userId) throw new Error('Unauthenticated');

  let where = and(eq(contracts.creatorId, userId));

  if (search) {
    where = and(where,
      or(
        ilike(contracts.title, `%${search}%`),
        ilike(contracts.contractNumber, `%${search}%`)
      )
    );
  }

  if (status && status !== 'all') {
    where = and(where, eq(contracts.status, status));
  }

  if (clientId && clientId !== 'all') {
    where = and(where, eq(contracts.clientId, clientId));
  }

  const data = await db.select().from(contracts).where(where).limit(limit).offset(offset).orderBy(desc(contracts.createdAt));
  const total = await db.select({ count: sql<number>`count(*)` }).from(contracts).where(where);

  return {
    contracts: data,
    total: Number(total[0].count),
  };
}

export async function fetchContract(id: string, authenticatedUserId?: string) {
    const userId = authenticatedUserId ?? (await getCurrentUser())?.id;
    if (!userId) throw new Error("Unauthenticated");

  const [contract] = await db.select().from(contracts).where(and(eq(contracts.id, id), eq(contracts.creatorId, userId)));
  if (!contract) throw new Error('Contract not found or unauthorized');
  return contract;
}

export async function createContract(data: NewContractInput) {
      const user = await getCurrentUser();
    if (!user) throw new Error("Unauthenticated");
    const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const contractNumber = await generateContractNumber(); // Assuming this function exists

  const [newContract] = await db.insert(contracts).values({
    id: uuidv4(),
    creatorId: userId,
    clientId: data.clientId,
    projectId: data.projectId ?? null,
    quoteId: data.quoteId ?? null,
    templateId: data.templateId ?? null,
    title: data.title,
    contractNumber,
    status: data.status ?? 'draft',
    content: data.content ?? '',
    currency: data.currency ?? 'KES',
    totalAmount: data.totalAmount ?? null,
    token: uuidv4(), // Generate a unique token for public access
    expiresAt: data.expiresAt ?? null,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();

  // Log event
  await db.insert(contractEvents).values({
    id: uuidv4(),
    contractId: newContract.id,
    eventType: 'created',
    metadata: { ...data },
    createdAt: new Date(),
  });

  // Publish activity
  await publishActivity({
    creatorId: userId,
    module: "contracts",
    eventType: "created",
    entityType: "contract",
    entityId: newContract.id,
    title: "Contract created",
    description: newContract.title,
    href: `/admin/contracts/${newContract.id}`,
    idempotencyKey: `${userId}:contracts:created:${newContract.id}`,
  });

  return newContract;
}

export async function updateContract(id: string, data: ContractInput) {
      const user = await getCurrentUser();
    if (!user) throw new Error("Unauthenticated");
    const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const [updatedContract] = await db.update(contracts).set({
    ...data,
    updatedAt: new Date(),
  }).where(and(eq(contracts.id, id), eq(contracts.creatorId, userId))).returning();

  if (!updatedContract) throw new Error('Contract not found or unauthorized');

  await db.insert(contractEvents).values({
    id: uuidv4(),
    contractId: updatedContract.id,
    eventType: 'updated',
    metadata: { ...data },
    createdAt: new Date(),
  });

  return updatedContract;
}

export async function deleteContract(id: string) {
      const user = await getCurrentUser();
    if (!user) throw new Error("Unauthenticated");
    const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const [deletedContract] = await db.delete(contracts).where(and(eq(contracts.id, id), eq(contracts.creatorId, userId))).returning();

  if (!deletedContract) throw new Error('Contract not found or unauthorized');

  await db.insert(contractEvents).values({
    id: uuidv4(),
    contractId: deletedContract.id,
    eventType: 'deleted',
    metadata: { id: deletedContract.id },
    createdAt: new Date(),
  });

  return deletedContract;
}

export async function sendContract(id: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthenticated");
  const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const contract = await fetchContract(id);
  if (!contract) throw new Error('Contract not found or unauthorized');
  if (contract.status !== 'draft') {
    throw new Error('Contract must be in draft status before sending');
  }

  const [updatedContract] = await db.update(contracts).set({
    status: 'sent',
    sentAt: new Date(),
    updatedAt: new Date(),
  }).where(and(eq(contracts.id, id), eq(contracts.creatorId, userId))).returning();

  if (!updatedContract) throw new Error('Contract not found or unauthorized');

  await db.insert(contractEvents).values({
    id: uuidv4(),
    contractId: updatedContract.id,
    eventType: 'sent',
    metadata: {},
    createdAt: new Date(),
  });

  // Publish activity
  await publishActivity({
    creatorId: userId,
    module: "contracts",
    eventType: "sent",
    entityType: "contract",
    entityId: updatedContract.id,
    title: "Contract sent to client",
    description: updatedContract.title,
    href: `/admin/contracts/${updatedContract.id}`,
    idempotencyKey: `${userId}:contracts:sent:${updatedContract.id}`,
  });

  return updatedContract;
}

export async function duplicateContract(id: string) {
      const user = await getCurrentUser();
    if (!user) throw new Error("Unauthenticated");
    const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const contract = await fetchContract(id);
  const contractNumber = await generateContractNumber();

  const [newContract] = await db.insert(contracts).values({
    id: uuidv4(),
    creatorId: userId,
    clientId: contract.clientId,
    projectId: contract.projectId,
    quoteId: contract.quoteId,
    templateId: contract.templateId,
    title: `${contract.title} (Copy)`,
    contractNumber,
    status: 'draft',
    content: contract.content,
    currency: contract.currency,
    totalAmount: contract.totalAmount,
    token: uuidv4(),
    expiresAt: contract.expiresAt,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();

  // Log event
  await db.insert(contractEvents).values({
    id: uuidv4(),
    contractId: newContract.id,
    eventType: 'duplicated',
    metadata: { originalContractId: id },
    createdAt: new Date(),
  });

  return newContract;
}

export async function saveContractAsTemplate(id: string, data: ContractTemplateInput) {
      const user = await getCurrentUser();
    if (!user) throw new Error("Unauthenticated");
    const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const contract = await fetchContract(id);

  const [newTemplate] = await db.insert(contractTemplates).values({
    id: uuidv4(),
    creatorId: userId,
    name: data.name ?? contract.title,
    description: data.description ?? '',
    category: data.category ?? 'General Business',
    documentType: data.documentType ?? 'services',
    content: contract.content,
    variables: data.variables ?? [],
    isSystemTemplate: false,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();

  // Log event
  await db.insert(contractEvents).values({
    id: uuidv4(),
    contractId: id,
    eventType: 'saved_as_template',
    metadata: { templateId: newTemplate.id },
    createdAt: new Date(),
  });

  return newTemplate;
}

export async function fetchContractStats(authenticatedUserId?: string) {
  const userId = authenticatedUserId ?? (await getCurrentUser())?.id;
  if (!userId) throw new Error("Unauthenticated");
  if (!userId) throw new Error('Unauthenticated');

  const stats = await db.select({
    total: sql<number>`count(*)`,
    draft: sql<number>`count(*) filter (where ${eq(contracts.status, 'draft')})`,
    sent: sql<number>`count(*) filter (where ${eq(contracts.status, 'sent')})`,
    viewed: sql<number>`count(*) filter (where ${eq(contracts.status, 'viewed')})`,
    awaiting_signature: sql<number>`count(*) filter (where ${eq(contracts.status, 'awaiting_signature')})`,
    signed: sql<number>`count(*) filter (where ${eq(contracts.status, 'signed')})`,
    declined: sql<number>`count(*) filter (where ${eq(contracts.status, 'declined')})`,
    expired: sql<number>`count(*) filter (where ${eq(contracts.status, 'expired')})`,
    cancelled: sql<number>`count(*) filter (where ${eq(contracts.status, 'cancelled')})`,
  }).from(contracts).where(eq(contracts.creatorId, userId));

  return stats[0];
}

export async function fetchContractTemplates({ search, category, limit = 50, offset = 0 }: {
  search?: string;
  category?: string;
  limit?: number;
  offset?: number;
}, authenticatedUserId?: string) {
  const userId = authenticatedUserId ?? (await getCurrentUser())?.id;
  if (!userId) throw new Error("Unauthenticated");
  if (!userId) throw new Error('Unauthenticated');

  let where = and(
    or(
      eq(contractTemplates.isSystemTemplate, true),
      eq(contractTemplates.creatorId, userId)
    ),
    eq(contractTemplates.isActive, true)
  );

  if (search) {
    where = and(where,
      or(
        ilike(contractTemplates.name, `%${search}%`),
        ilike(contractTemplates.description, `%${search}%`)
      )
    );
  }

  if (category && category !== 'all') {
    where = and(where, ilike(contractTemplates.category, category));
  }

  const data = await db.select().from(contractTemplates).where(where).limit(limit).offset(offset).orderBy(desc(contractTemplates.createdAt));
  const total = await db.select({ count: sql<number>`count(*)` }).from(contractTemplates).where(where);

  return {
    templates: data,
    total: Number(total[0].count),
  };
}

export async function createContractTemplate(
  data: ContractTemplateInput & {
    name: string;
    category: string;
    documentType: string;
    content: string;
  },
) {
      const user = await getCurrentUser();
    if (!user) throw new Error("Unauthenticated");
    const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const [newTemplate] = await db.insert(contractTemplates).values({
    id: uuidv4(),
    creatorId: userId,
    name: data.name,
    description: data.description ?? '',
    category: data.category,
    documentType: data.documentType,
    content: data.content,
    variables: data.variables ?? [],
    isSystemTemplate: data.isSystemTemplate ?? false,
    isActive: data.isActive ?? true,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).returning();

  return newTemplate;
}

export async function updateContractTemplate(id: string, data: ContractTemplateInput) {
      const user = await getCurrentUser();
    if (!user) throw new Error("Unauthenticated");
    const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const [updatedTemplate] = await db.update(contractTemplates).set({
    ...data,
    updatedAt: new Date(),
  }).where(and(eq(contractTemplates.id, id), or(
    eq(contractTemplates.isSystemTemplate, true),
    eq(contractTemplates.creatorId, userId)
  ))).returning();

  return updatedTemplate;
}

export async function deleteContractTemplate(id: string) {
      const user = await getCurrentUser();
    if (!user) throw new Error("Unauthenticated");
    const userId = user.id;
  if (!userId) throw new Error('Unauthenticated');

  const [deletedTemplate] = await db.delete(contractTemplates).where(and(eq(contractTemplates.id, id), or(
    eq(contractTemplates.isSystemTemplate, true),
    eq(contractTemplates.creatorId, userId)
  ))).returning();

  return deletedTemplate;
}

// Public API functions (no authentication required for viewing/signing by client)

export async function getPublicContract(token: string) {
  const [contract] = await db.select().from(contracts).where(eq(contracts.token, token));
  if (!contract) throw new Error('Contract not found');

  if (contract.status === 'sent') {
    const viewedAt = new Date();
    const [viewedContract] = await db.update(contracts).set({
      status: 'viewed',
      viewedAt,
      updatedAt: viewedAt,
    }).where(and(eq(contracts.id, contract.id), eq(contracts.status, 'sent'))).returning();

    if (viewedContract) {
      await db.insert(contractEvents).values({
        id: uuidv4(),
        contractId: contract.id,
        eventType: 'viewed',
        metadata: {},
        createdAt: viewedAt,
      });

      // Publish activity for viewed contract
      await publishActivity({
        creatorId: contract.creatorId,
        module: "contracts",
        eventType: "viewed",
        entityType: "contract",
        entityId: contract.id,
        title: "Contract viewed",
        description: contract.title,
        href: `/admin/contracts/${contract.id}`,
        idempotencyKey: `${contract.creatorId}:contracts:viewed:${contract.id}:${Date.now()}`,
        actorType: "client",
      });

      return viewedContract;
    }
  }

  return contract;
}

export async function signPublicContract(token: string, signatureData: unknown) {
  const [existingContract] = await db.select().from(contracts).where(eq(contracts.token, token));
  if (!existingContract) throw new Error('Contract not found');
  if (!['sent', 'viewed', 'awaiting_signature'].includes(existingContract.status)) {
    throw new Error(`Contract cannot be signed while ${existingContract.status}`);
  }
  if (existingContract.expiresAt && new Date(existingContract.expiresAt).getTime() <= Date.now()) {
    throw new Error('Contract has expired');
  }

  const signedAt = new Date();
  const signature = typeof signatureData === 'object' && signatureData !== null
    ? signatureData as { signerName?: string; signerEmail?: string; ipAddress?: string; userAgent?: string }
    : {};
  const [contract] = await db.update(contracts).set({
    status: 'signed',
    signedAt,
    signerName: signature.signerName,
    signerEmail: signature.signerEmail,
    signedIp: signature.ipAddress,
    signedUserAgent: signature.userAgent,
    updatedAt: signedAt,
  }).where(and(eq(contracts.token, token), eq(contracts.status, existingContract.status))).returning();

  if (!contract) throw new Error('Contract was not updated');

  await db.insert(contractEvents).values({
    id: uuidv4(),
    contractId: contract.id,
    eventType: 'signed',
    metadata: signatureData,
    createdAt: new Date(),
  });

  // Publish activity for signed contract
  await publishActivity({
    creatorId: contract.creatorId,
    module: "contracts",
    eventType: "signed",
    entityType: "contract",
    entityId: contract.id,
    title: "Contract signed",
    description: contract.title,
    href: `/admin/contracts/${contract.id}`,
    idempotencyKey: `${contract.creatorId}:contracts:signed:${contract.id}`,
    actorType: "client",
  });

  return contract;
}

export async function declinePublicContract(token: string, signatureData: unknown) {
  const [existingContract] = await db.select().from(contracts).where(eq(contracts.token, token));
  if (!existingContract) throw new Error('Contract not found');
  if (!['sent', 'viewed', 'awaiting_signature'].includes(existingContract.status)) {
    throw new Error(`Contract cannot be declined while ${existingContract.status}`);
  }
  if (existingContract.expiresAt && new Date(existingContract.expiresAt).getTime() <= Date.now()) {
    throw new Error('Contract has expired');
  }

  const declinedAt = new Date();
  const signature = typeof signatureData === 'object' && signatureData !== null
    ? signatureData as { signerName?: string; signerEmail?: string; ipAddress?: string; userAgent?: string }
    : {};
  const [contract] = await db.update(contracts).set({
    status: 'declined',
    signerName: signature.signerName,
    signerEmail: signature.signerEmail,
    signedIp: signature.ipAddress,
    signedUserAgent: signature.userAgent,
    declinedAt,
    updatedAt: declinedAt,
  }).where(and(eq(contracts.token, token), eq(contracts.status, existingContract.status))).returning();

  if (!contract) throw new Error('Contract was not updated');

  await db.insert(contractEvents).values({
    id: uuidv4(),
    contractId: contract.id,
    eventType: 'declined',
    metadata: signatureData,
    createdAt: declinedAt,
  });

  // Publish activity for declined contract
  await publishActivity({
    creatorId: contract.creatorId,
    module: "contracts",
    eventType: "declined",
    entityType: "contract",
    entityId: contract.id,
    title: "Contract declined",
    description: contract.title,
    href: `/admin/contracts/${contract.id}`,
    idempotencyKey: `${contract.creatorId}:contracts:declined:${contract.id}`,
    actorType: "client",
  });

  return contract;
}

// Add the named exports that the API routes expect
export const fetchContractByToken = getPublicContract;
export const fetchContractEvents = async (contractId: string, authenticatedUserId?: string) => {
    const userId = authenticatedUserId ?? (await getCurrentUser())?.id;
    if (!userId) throw new Error("Unauthenticated");
  if (!userId) throw new Error('Unauthenticated');

  // Verify that the contract belongs to the current user
  const [contract] = await db.select().from(contracts).where(
    and(eq(contracts.id, contractId), eq(contracts.creatorId, userId))
  );

  if (!contract) {
    throw new Error('Contract not found or unauthorized');
  }

  return db.select().from(contractEvents).where(eq(contractEvents.contractId, contractId));
};
export const saveAsTemplate = (id: string, name: string, description: string) => saveContractAsTemplate(id, { name, description });
