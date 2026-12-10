<template>
    <div class="bg-gradient-to-tr from-green to-orange rounded p-4 flex flex-col justify-center items-center mb-60">
        <h2 class="text-xl font-bold">{{title}}</h2>
        <p>{{description}}</p>
        <div class="mt-4">
            <button @click="resolve(false)" :disabled="busy" class="rounded bg-red-600 mr-4 p-2 w-16 shadow-lg hover:shadow-none disabled:opacity-50">{{denytext}}</button>
            <button @click="resolve(true)" :disabled="busy" class="rounded bg-green p-2 w-16 shadow-lg hover:shadow-none disabled:opacity-50">{{accepttext}}</button>
        </div>
    </div>
</template>

<script>
    export default {
        emits: ["decision"],
        props: {
            title: {
                type: String,
                required: true
            },
            description: {
                type: String,
                default() {
                    return "";
                }
            },
            accepttext: {
                type: String,
                default() {
                    return "Yes"
                }
            },
            denytext: {
                type: String,
                default() {
                    return "No"
                }
            },
            busy: {
                type: Boolean,
                default: false
            }
        },
        methods: {
            resolve(value) {
                this.$emit("decision", value);
            }
        }
    }
</script>