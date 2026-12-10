<template>
    <div role="status" class="flex flex-row justify-center items-center mt-12">
        <!-- browsers return the full address for data, which Vue takes for a different one than the server sent -->
        <object width="300" height="300" type="image/svg+xml" :data="animation" data-allow-mismatch="attribute">
            <img src="@/assets/animated/logo-paste-loading.svg" alt="" />
        </object>
        <div class="bg-gradient-to-tr from-green to-orange rounded p-6 h-min hidden md:block">
            <h2 class="text-2xl font-bold">{{ text }}</h2>
        </div>
    </div>
</template>

<script setup>
import animation from "@/assets/animated/logo-paste-loading.svg";

defineProps({
    text: { type: String, required: true }
});
</script>
