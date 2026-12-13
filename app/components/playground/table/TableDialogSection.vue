<script setup lang="ts">
type ContactRow = {
  id: number
  name: string
  company: string
  email: string
  city: string
}

const rows: ContactRow[] = [
  { id: 1, name: 'Elin Berg', company: 'Nordic Cloud AB', email: 'elin@nordic.example', city: 'Stockholm' },
  { id: 2, name: 'Tomas Weber', company: 'Alpen Robotics GmbH', email: 'tomas@alpen.example', city: 'Munich' },
  { id: 3, name: 'Inês Costa', company: 'Tagus Logistics Lda', email: 'ines@tagus.example', city: 'Lisbon' },
  { id: 4, name: 'Petr Dvořák', company: 'Vltava Systems s.r.o.', email: 'petr@vltava.example', city: 'Prague' },
  { id: 5, name: 'Yuki Mori', company: 'Kanto Sensors Co.', email: 'yuki@kanto.example', city: 'Yokohama' },
]

const columns: TableColumn<ContactRow>[] = [
  new TableColumn<ContactRow>({ field: 'name', label: 'Name', dataType: 'string', width: '160px', alwaysVisible: true }),
  new TableColumn<ContactRow>({ field: 'company', label: 'Company', dataType: 'string', width: '200px' }),
  new TableColumn<ContactRow>({ field: 'email', label: 'Email', dataType: 'string', width: '200px' }),
  new TableColumn<ContactRow>({ field: 'city', label: 'City', dataType: 'string', width: '130px' }),
]

const isOpen = ref(false)
const submitCount = ref(0)
</script>

<template>
  <div class="section-stack">
    <div>
      <Btn
        label="Open the contacts dialog"
        no-uppercase
        outlined
        data-testid="table-dialog-open"
        @click="isOpen = true"
      />
    </div>

    <Dialog
      v-model="isOpen"
      title="Contacts"
      data-testid="table-dialog"
      :ui="{ base: 'w-3xl max-w-[95vw]' }"
    >
      <Form
        no-controls
        @submit="submitCount++"
      >
        <div class="table-frame">
          <Table
            :rows
            :columns
            :features="['columnSelection', 'search']"
            :modifiers="{ useUrl: false }"
            no-state
            :storage-key="null"
            :column-selection-drawer-props="{ title: 'Contact columns' }"
          />
        </div>
      </Form>
    </Dialog>

    <div class="section-readout">
      <span data-testid="table-dialog-submits">form submits: {{ submitCount }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.section-stack {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.table-frame {
  display: flex;
  height: 20rem;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.section-readout {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
