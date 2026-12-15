import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const findUserByIdMock = vi.fn();
const findUserByEmailMock = vi.fn();

vi.mock("@/auth", () => ({
  auth: authMock,
}));

vi.mock("@/services/user.service", () => ({
  findUserById: findUserByIdMock,
  findUserByEmail: findUserByEmailMock,
}));

describe("current-user strict auth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null and throws 401 when no session exists (no demo fallback)", async () => {
    authMock.mockResolvedValue(null);
    const { getCurrentUser, requireCurrentUser } = await import(
      "../current-user"
    );

    expect(await getCurrentUser()).toBeNull();
    await expect(requireCurrentUser()).rejects.toMatchObject({
      status: 401,
      message: "Unauthorized",
    });
    expect(findUserByIdMock).not.toHaveBeenCalled();
    expect(findUserByEmailMock).not.toHaveBeenCalled();
  });

  it("resolves the Prisma user when an authenticated session is present", async () => {
    authMock.mockResolvedValue({
      user: {
        id: "user-123",
        email: "jane@example.com",
        name: "Jane",
        image: "https://example.com/avatar.png",
      },
    });
    findUserByIdMock.mockResolvedValue({
      id: "user-123",
      name: "Jane",
      email: "jane@example.com",
    });

    const { getCurrentUser, requireCurrentUser } = await import(
      "../current-user"
    );

    const current = await getCurrentUser();
    expect(current).toEqual({
      id: "user-123",
      name: "Jane",
      email: "jane@example.com",
      image: "https://example.com/avatar.png",
    });
    await expect(requireCurrentUser()).resolves.toMatchObject({
      id: "user-123",
    });
  });
});
