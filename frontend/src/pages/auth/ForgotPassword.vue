<template>
  <form class="space-y-3 max-w-sm" @submit.prevent="submit">
    <h2 class="text-xl font-semibold">Mot de passe oublié</h2>

    <template v-if="!sent">
      <p class="text-sm text-gray-600 dark:text-gray-400">
        Saisissez l'email de votre compte : vous recevrez un lien pour choisir
        un nouveau mot de passe.
      </p>

      <input
        v-model.trim="email"
        type="email"
        placeholder="Email"
        name="email"
        aria-label="Email"
        class="border p-2 w-full dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-500"
        autocomplete="email"
        required
      />

      <button
        type="submit"
        class="border px-3 py-2 dark:border-gray-700 dark:hover:bg-gray-800"
        :disabled="loading"
      >
        {{ loading ? "Envoi…" : "Envoyer le lien" }}
      </button>

      <p
        v-if="error"
        role="alert"
        class="text-red-600 text-sm dark:text-red-400"
      >
        {{ error }}
      </p>
    </template>

    <!-- Always rendered so screen readers announce the message when it appears. -->
    <p role="status" class="text-sm text-green-600 dark:text-green-400">
      <template v-if="sent">
        Si un compte existe pour cet email, un lien de réinitialisation vient
        d'être envoyé. Il est valable 1 heure.
      </template>
    </p>

    <RouterLink :to="{ name: 'auth/login' }" class="block text-sm underline">
      Retour à la connexion
    </RouterLink>
  </form>
</template>

<script setup lang="ts">
import { ref } from "vue";
import api from "@/api/http";
import { apiErrorMessage } from "@/utils/http";

const email = ref("");
const loading = ref(false);
const sent = ref(false);
const error = ref("");

const submit = async () => {
  loading.value = true;
  error.value = "";
  try {
    await api.post("/auth/forgot-password", { email: email.value });
    sent.value = true;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e) ?? "L'envoi a échoué, réessayez.";
  } finally {
    loading.value = false;
  }
};
</script>
