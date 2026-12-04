<template>
  <UContainer class="py-16 sm:py-24">
    <div class="max-w-2xl">
      <UBadge
        color="success"
        variant="subtle"
        icon="i-lucide-check"
      >
        Nuxt UI installed
      </UBadge>

      <h1 class="mt-5 text-4xl font-semibold tracking-tight text-highlighted sm:text-5xl">
        Your Nuxt app starts here
      </h1>

      <p class="mt-4 text-lg text-muted">
        This compact page proves that Nuxt UI, Tailwind CSS, and the app shell are ready.
        Replace it with your product.
      </p>
    </div>

    <UCard class="mt-10">
      <template #header>
        <div class="flex items-center gap-3">
          <UIcon
            name="i-lucide-blocks"
            class="size-5 text-primary"
          />
          <h2 class="font-medium text-highlighted">
            Included starter
          </h2>
        </div>
      </template>

      <div class="grid gap-6 sm:grid-cols-3">
        <div>
          <h3 class="font-medium text-highlighted">
            Pages
          </h3>
          <p class="mt-1 text-sm text-muted">
            Edit <code>app/pages</code>.
          </p>
        </div>

        <div>
          <h3 class="font-medium text-highlighted">
            Components
          </h3>
          <p class="mt-1 text-sm text-muted">
            Add reusable UI to <code>app/components</code>.
          </p>
        </div>

        <div>
          <h3 class="font-medium text-highlighted">
            Theme
          </h3>
          <p class="mt-1 text-sm text-muted">
            Adjust colors in <code>app/app.config.ts</code>.
          </p>
        </div>
      </div>
    </UCard>
  </UContainer>
</template>
