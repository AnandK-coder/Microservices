import { prisma } from "../config/prisma";

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });
}

export async function createUser(params: {
  email: string;
  passwordHash?: string;
  displayName?: string | null;
}) {
  const { email, passwordHash, displayName } = params;
  return prisma.user.create({
    data: {
      email: email.toLowerCase(),
      passwordHash: passwordHash ?? null,
      displayName: displayName ?? null,
    },
  });
}

export async function updateUser(id: string, data: Parameters<typeof prisma.user.update>[0]["data"]) {
  return prisma.user.update({
    where: { id },
    data,
  });
}

export async function findUserById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}

