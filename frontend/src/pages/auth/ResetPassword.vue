<template>
  <form class="space-y-3 max-w-sm" @submit.prevent="submit">
    <h2 class="text-xl font-semibold">Nouveau mot de passe</h2>

    <p
      v-if="!token"
      role="alert"
      class="text-sm text-red-600 dark:text-red-400"
    >
      Lien de réinitialisation invalide ou incomplet.
    </p>

    <template v-else>
      <div class="space-y-1">
        <label for="new-password" class="text-sm font-medium">
          Nouveau mot de passe
        </label>
        <input
          id="new-password"
          v-model="password"
          type="password"
          class="border p-2 w-full dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
          autocomplete="new-password"
          required
        />
        <p class="text-xs text-gray-500 dark:text-gray-400">
          8+ caractères, avec majuscule, minuscule, chiffre et caractère
          spécial.
        </p>
      </div>

      <div class="space-y-1">
        <label for="confirm-password" class="text-sm font-medium">
          Confirmation
        </label>
        <input
          id="confirm-password"
          v-model="confirm"
          type="password"
          class="border p-2 w-full dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
          autocomplete="new-password"
          required
        />
        <p
          v-if="confirm && password !== confirm"
          class="text-xs text-red-600 dark:text-red-400"
        >
          Ne correspond pas.
        </p>
      </div>

      <button
        type="submit"
        class="border px-3 py-2 dark:border-gray-700 dark:hover:bg-gray-800"
        :disabled="loading || !canSubmit"
      >
        {{ loading ? "Enregistrement…" : "Changer le mot de passe" }}
      </button>

      <p
        v-if="error"
        role="alert"
        class="text-red-600 text-sm dark:text-red-400"
      >
        {{ error }}
      </p>
    </template>

    <RouterLink
      :to="{ name: 'auth/forgot-password' }"
      class="block text-sm underline"
    >
      Demander un nouveau lien
    </RouterLink>
  </form>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { toast } from "vue-sonner";
import api from "@/api/http";
import { apiErrorMessage } from "@/utils/http";

const route = useRoute();
const router = useRouter();
const queryToken = route.query.token;
const token = typeof queryToken === "string" ? queryToken : "";
// Drop the one-time token from the address bar (history, shared screenshots).
if (token) router.replace({ query: {} });
const password = ref("");
const confirm = ref("");
const loading = ref(false);
const error = ref("");
const canSubmit = computed(
  () => password.value.length > 0 && password.value === confirm.value,
);

const submit = async () => {
  if (!canSubmit.value) return;
  loading.value = true;
  error.value = "";
  try {
    await api.post("/auth/reset-password", {
      token,
      new_password: password.value,
    });
    toast.success("Mot de passe modifié. Vous pouvez vous connecter.");
    router.replace({ name: "auth/login" });
  } catch (e: unknown) {
    error.value = apiErrorMessage(e) ?? "Le lien est invalide ou a expiré.";
  } finally {
    loading.value = false;
  }
};
</script>
