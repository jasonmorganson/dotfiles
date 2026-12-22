if [[ $- == *i* && -z ${BASH_COMPLETION:-} && -r "{{ system_brew_prefix }}/opt/bash-completion/etc/bash_completion" ]] &&
    ! declare -F _get_comp_words_by_ref >/dev/null; then
    BASH_COMPLETION="{{ system_brew_prefix }}/opt/bash-completion/etc/bash_completion"
    source "$BASH_COMPLETION"
fi
