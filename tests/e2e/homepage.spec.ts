import { expect, test } from "@playwright/test";

test("homepage shows private app shell and login entry point", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "NextAuth is connected to Prisma and ready for provider testing.",
  );
  await expect(
    page.getByRole("link", {
      name: "Open login",
    }),
  ).toBeVisible();
  await expect(page.getByText("Signed out")).toBeVisible();
});
