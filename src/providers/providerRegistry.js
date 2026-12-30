const ALLOWED_INTEGRATION_TYPES = new Set([
    "official-api",
    "authorized-interface"
]);

const DOMAIN_PATTERN =
    /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function createProviderRegistry() {
    const providers = new Map();
    const domainOwners = new Map();

    function registerProvider(provider) {
        if (!provider || typeof provider !== "object" || Array.isArray(provider)) {
            throw new TypeError("Provider must be an object.");
        }

        if (
            typeof provider.id !== "string" ||
            !/^[a-z0-9][a-z0-9-]{0,63}$/.test(provider.id)
        ) {
            throw new TypeError("Provider ID must be a valid lowercase identifier.");
        }

        if (typeof provider.name !== "string" || !provider.name.trim()) {
            throw new TypeError("Provider name is required.");
        }

        if (!ALLOWED_INTEGRATION_TYPES.has(provider.integrationType)) {
            throw new TypeError("Provider must use an approved integration type.");
        }

        if (typeof provider.execute !== "function") {
            throw new TypeError("Provider must implement an execute function.");
        }

        if (providers.has(provider.id)) {
            throw new Error(`Provider "${provider.id}" is already registered.`);
        }

        const domains = provider.domains ?? [];

        if (
            !Array.isArray(domains) ||
            domains.some(domain =>
                typeof domain !== "string" ||
                !DOMAIN_PATTERN.test(domain.toLowerCase())
            )
        ) {
            throw new TypeError("Provider domains must be valid hostnames.");
        }

        const normalizedDomains = [...new Set(
            domains.map(domain => domain.toLowerCase())
        )];

        for (const domain of normalizedDomains) {
            if (domainOwners.has(domain)) {
                throw new Error(`Domain "${domain}" is already registered.`);
            }
        }

        const registered = Object.freeze({
            id: provider.id,
            name: provider.name.trim(),
            integrationType: provider.integrationType,
            description: typeof provider.description === "string"
                ? provider.description.trim()
                : "",
            domains: Object.freeze(normalizedDomains),
            execute: provider.execute
        });

        providers.set(registered.id, registered);

        for (const domain of normalizedDomains) {
            domainOwners.set(domain, registered.id);
        }

        return registered;
    }

    function getProvider(id) {
        return providers.get(id) || null;
    }

    function getProviderForUrl(input) {
        if (typeof input !== "string") return null;

        try {
            const url = new URL(input);

            if (
                url.protocol !== "https:" ||
                url.username ||
                url.password
            ) {
                return null;
            }

            const providerId = domainOwners.get(
                url.hostname.toLowerCase()
            );

            return providerId ? getProvider(providerId) : null;
        } catch {
            return null;
        }
    }

    function listProviders() {
        return Array.from(providers.values(), provider => Object.freeze({
            id: provider.id,
            name: provider.name,
            integrationType: provider.integrationType,
            description: provider.description,
            domains: provider.domains
        }));
    }

    return Object.freeze({
        registerProvider,
        getProvider,
        getProviderForUrl,
        listProviders
    });
}

module.exports = { createProviderRegistry };


