if [[ $- == *i* && -z ${BASH_COMPLETION:-} && -r "{{ system_brew_prefix }}/opt/bash-completion/etc/bash_completion" ]] &&
    ! declare -F _get_comp_words_by_ref >/dev/null; then
    BASH_COMPLETION="{{ system_brew_prefix }}/opt/bash-completion/etc/bash_completion"
    # Click completions request nosort, which Bash added in 4.4.
    if (( BASH_VERSINFO[0] * 10 + BASH_VERSINFO[1] < 44 )) && ! declare -F complete >/dev/null; then
        complete() {
            if [[ $1 == -o && $2 == nosort ]]; then shift 2; fi
            builtin complete "$@"
        }
        source "$BASH_COMPLETION"
        unset -f complete
    else
        source "$BASH_COMPLETION"
    fi
fi
