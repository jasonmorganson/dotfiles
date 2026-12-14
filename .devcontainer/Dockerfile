# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04

USER vscode

COPY --chown=vscode:vscode . /tmp/dotfiles

RUN --mount=type=secret,id=GITHUB_TOKEN,env=GITHUB_TOKEN,required=true \
    --mount=type=secret,id=GITHUB_USER,env=GITHUB_USER,required=true \
    sudo cp /etc/pam.d/chsh /tmp/chsh.pam && \
    sudo sed -i '1i auth sufficient pam_permit.so' /etc/pam.d/chsh && \
    /tmp/dotfiles/install.sh && \
    test "$(getent passwd vscode | cut -d: -f7)" = /home/linuxbrew/.linuxbrew/bin/fish && \
    sudo mv /tmp/chsh.pam /etc/pam.d/chsh

WORKDIR /home/vscode
