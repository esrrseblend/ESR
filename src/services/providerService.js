const { createProviderRegistry } = require("../providers/providerRegistry");

const registry = createProviderRegistry();

function detectProvider(input) {
    return registry.getProviderForUrl(input);
}

function listProviders() {
    return registry.listProviders().map(provider => ({
        id: provider.id,
        name: provider.name,
        integrationType: provider.integrationType,
        description: provider.description
    }));
}

module.exports = {
    registry,
    detectProvider,
    listProviders
};
