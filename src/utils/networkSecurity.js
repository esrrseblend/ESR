const ipaddr = require("ipaddr.js");

function isPublicAddress(address) {
    try {
        const parsed = ipaddr.parse(address);

        if (parsed.kind() === "ipv6" && parsed.isIPv4MappedAddress()) {
            return false;
        }

        return parsed.range() === "unicast";
    } catch {
        return false;
    }
}

module.exports = { isPublicAddress };
