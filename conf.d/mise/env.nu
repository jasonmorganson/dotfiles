let mise_path = $nu.default-config-dir | path join "mise.nu"
^~/.local/bin/mise activate nu | save $mise_path --force
