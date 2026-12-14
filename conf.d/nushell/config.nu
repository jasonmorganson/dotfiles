use ($nu.default-config-dir | path join "mise.nu")

let user_autoload = $nu.default-config-dir | path join "autoload"
mkdir $user_autoload
source integrations/fnox.nu
source integrations/wt.nu

let vendor_autoload = $nu.data-dir | path join "vendor" "autoload"
mkdir $vendor_autoload
source integrations/starship.nu
