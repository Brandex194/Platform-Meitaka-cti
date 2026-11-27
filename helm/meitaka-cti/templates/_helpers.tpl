{{- define "meitaka-cti.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "meitaka-cti.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name (default .Chart.Name .Values.nameOverride) | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}

{{- define "meitaka-cti.labels" -}}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
app.kubernetes.io/name: {{ include "meitaka-cti.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{- define "meitaka-cti.selectorLabels" -}}
app.kubernetes.io/name: {{ include "meitaka-cti.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{- define "meitaka-cti.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "meitaka-cti.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{/* Common backend env — secrets via secretKeyRef only, no plain-text values */}}
{{- define "meitaka-cti.backendEnv" -}}
- name: DATABASE_URL
  value: {{ .Values.database.url | quote }}
- name: REDIS_URL
  value: {{ .Values.redis.url | quote }}
- name: KEYCLOAK_SERVER_URL
  value: {{ .Values.keycloak.serverUrl | quote }}
- name: KEYCLOAK_REALM
  value: {{ .Values.keycloak.realm | quote }}
- name: KEYCLOAK_CLIENT_ID
  value: {{ .Values.keycloak.clientId | quote }}
- name: ENCRYPTION_MASTER_KEY
  valueFrom:
    secretKeyRef:
      name: {{ .Values.encryption.masterKeySecretName }}
      key: {{ .Values.encryption.masterKeySecretKey }}
{{- end }}
